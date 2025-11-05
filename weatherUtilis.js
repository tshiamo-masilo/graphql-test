import axios from 'axios';

// API endpoints
const GEOCODE_API = 'https://geocoding-api.open-meteo.com/v1/search';
const FORECAST_API = 'https://api.open-meteo.com/v1/forecast';

// WMO Weather interpretation codes
const WMO_CODES = {
  SNOW: [71, 73, 75, 77, 85, 86],
  RAIN: [51, 53, 55, 61, 63, 65, 80, 81, 82],
  CLEAR: [0, 1, 2],
  CLOUDY: [3, 45, 48]
};

/**
 * Search for cities based on partial query
 * @param {string} query - City name (partial or complete)
 * @returns {Promise<Array>} Array of matching cities
 */
export async function searchCities(query) {
  if (!query || query.length < 2) return [];

  try {
    const { data } = await axios.get(GEOCODE_API, {
      params: { name: query, count: 5, language: 'en' }
    });

    return (data.results || []).map(r => ({
      name: r.name,
      country: r.country,
      latitude: r.latitude,
      longitude: r.longitude
    }));
  } catch (error) {
    console.error('Error searching cities:', error.message);
    return [];
  }
}

/**
 * Find exact city match or return closest match
 * @param {string} cityName - City name
 * @returns {Promise<Object|null>} City object or null
 */
export async function findCityExact(cityName) {
  const results = await searchCities(cityName);
  if (!results.length) return null;
  
  return results.find(c => 
    c.name.toLowerCase() === cityName.toLowerCase()
  ) || results[0];
}

/**
 * Get weather forecast for coordinates
 * @param {number} lat - Latitude
 * @param {number} lon - Longitude
 * @returns {Promise<Array>} Array of daily forecasts
 */
export async function getForecast(lat, lon) {
  try {
    const { data } = await axios.get(FORECAST_API, {
      params: {
        latitude: lat,
        longitude: lon,
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,windspeed_10m_max,weathercode',
        timezone: 'auto',
        forecast_days: 3
      }
    });

    const daily = data.daily;
    return daily.time.map((date, i) => ({
      date,
      maxTemp: daily.temperature_2m_max[i],
      minTemp: daily.temperature_2m_min[i],
      precipitationProbability: daily.precipitation_probability_max[i],
      windSpeed: daily.windspeed_10m_max[i],
      weatherCode: daily.weathercode[i]
    }));
  } catch (error) {
    console.error('Error fetching forecast:', error.message);
    throw new Error('Failed to fetch weather forecast');
  }
}

/**
 * Rank activities based on weather forecast
 * @param {Array} forecast - Array of daily weather forecasts
 * @returns {Array} Sorted array of activities with scores
 */
export function rankActivities(forecast) {
  const scores = {
    SKIING: 0,
    SURFING: 0,
    INDOOR_SIGHTSEEING: 0,
    OUTDOOR_SIGHTSEEING: 0
  };

  forecast.forEach(day => {
    const temp = (day.maxTemp + day.minTemp) / 2;
    const isSnow = WMO_CODES.SNOW.includes(day.weatherCode);
    const isRain = WMO_CODES.RAIN.includes(day.weatherCode);
    const isClear = WMO_CODES.CLEAR.includes(day.weatherCode);
    const wind = day.windSpeed;

    // Skiing: Cold temperatures + Snow
    if (temp < 5 && isSnow) scores.SKIING += 40;
    else if (temp < 10) scores.SKIING += 20;

    // Surfing: Warm + Windy conditions
    if (temp > 18 && wind > 15) scores.SURFING += 35;
    if (temp > 22) scores.SURFING += 20;

    // Outdoor Sightseeing: Comfortable, dry weather
    if (temp > 15 && temp < 30 && !isRain && wind < 20) {
      scores.OUTDOOR_SIGHTSEEING += 30;
    }

    // Indoor Sightseeing: Poor outdoor conditions
    if (isRain || temp < 0 || temp > 35) {
      scores.INDOOR_SIGHTSEEING += 25;
    }
  });

  // Normalize scores to 100
  const total = Object.values(scores).reduce((a, b) => a + b, 0) || 1;
  const ranked = Object.entries(scores)
    .map(([activity, score]) => ({
      activity: activity,
      score: Math.round((score / total) * 100),
      reason: generateReason(activity, forecast)
    }))
    .sort((a, b) => b.score - a.score);

  return ranked;
}

/**
 * Generate human-readable reason for activity ranking
 * @param {string} activity - Activity name
 * @param {Array} forecast - Weather forecast data
 * @returns {string} Reason for ranking
 */
function generateReason(activity, forecast) {
  const avgTemp = forecast.reduce((sum, d) => sum + (d.maxTemp + d.minTemp) / 2, 0) / forecast.length;
  const hasSnow = forecast.some(d => WMO_CODES.SNOW.includes(d.weatherCode));
  const hasRain = forecast.some(d => WMO_CODES.RAIN.includes(d.weatherCode));
  const avgWind = forecast.reduce((sum, d) => sum + d.windSpeed, 0) / forecast.length;

  switch (activity) {
    case 'SKIING':
      return hasSnow 
        ? 'Cold temperatures and snowfall expected.' 
        : 'Cool conditions but limited snowfall.';
    case 'SURFING':
      return avgTemp > 20 && avgWind > 15
        ? 'Warm with good wind conditions.'
        : 'Moderate conditions for surfing.';
    case 'INDOOR_SIGHTSEEING':
      return hasRain || avgTemp < 5 || avgTemp > 35
        ? 'Rain or extreme weather forecasted.'
        : 'Alternative indoor option available.';
    case 'OUTDOOR_SIGHTSEEING':
      return !hasRain && avgTemp > 15 && avgTemp < 30
        ? 'Mild and dry — perfect for exploring!'
        : 'Weather conditions variable.';
    default:
      return 'Conditions assessed.';
  }
}

// GraphQL Resolvers
export const resolvers = {
  Query: {
    searchCities: async (_, { query }) => {
      return searchCities(query);
    },

    getCityForecast: async (_, { city }) => {
      const cityObject = await findCityExact(city);
      if (!cityObject) throw new Error('City not found');

      const forecast = await getForecast(cityObject.latitude, cityObject.longitude);
      const rankedActivities = rankActivities(forecast);

      return {
        city: cityObject,
        forecast,
        rankedActivities
      };
    }
  }
};

export default resolvers;