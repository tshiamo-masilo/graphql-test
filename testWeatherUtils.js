import { describe, it, expect, vi, beforeEach } from 'vitest';
import axios from 'axios';
import { 
  searchCities, 
  findCityExact, 
  getForecast, 
  rankActivities 
} from './weatherUtils.js';

vi.mock('axios');

describe('weatherUtils', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('searchCities', () => {
    it('should return empty array for queries less than 2 characters', async () => {
      const result = await searchCities('a');
      expect(result).toEqual([]);
    });

    it('should return formatted city results', async () => {
      const mockData = {
        results: [
          {
            name: 'London',
            country: 'United Kingdom',
            latitude: 51.5074,
            longitude: -0.1278
          }
        ]
      };

      axios.get.mockResolvedValueOnce({ data: mockData });

      const result = await searchCities('London');
      
      expect(result).toHaveLength(1);
      expect(result[0]).toEqual({
        name: 'London',
        country: 'United Kingdom',
        latitude: 51.5074,
        longitude: -0.1278
      });
    });

    it('should handle API errors gracefully', async () => {
      axios.get.mockRejectedValueOnce(new Error('API Error'));
      
      const result = await searchCities('London');
      expect(result).toEqual([]);
    });

    it('should handle empty results', async () => {
      axios.get.mockResolvedValueOnce({ data: {} });
      
      const result = await searchCities('XYZ123');
      expect(result).toEqual([]);
    });
  });

  describe('findCityExact', () => {
    it('should return exact match when available', async () => {
      const mockData = {
        results: [
          { name: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522 },
          { name: 'Paris', country: 'USA', latitude: 33.6609, longitude: -95.5555 }
        ]
      };

      axios.get.mockResolvedValueOnce({ data: mockData });

      const result = await findCityExact('Paris');
      
      expect(result.name).toBe('Paris');
      expect(result.country).toBe('France');
    });

    it('should return first result if no exact match', async () => {
      const mockData = {
        results: [
          { name: 'New York', country: 'USA', latitude: 40.7128, longitude: -74.0060 }
        ]
      };

      axios.get.mockResolvedValueOnce({ data: mockData });

      const result = await findCityExact('New Yor');
      
      expect(result.name).toBe('New York');
    });

    it('should return null if no results found', async () => {
      axios.get.mockResolvedValueOnce({ data: { results: [] } });

      const result = await findCityExact('NonexistentCity');
      
      expect(result).toBeNull();
    });
  });

  describe('getForecast', () => {
    it('should fetch and format weather forecast', async () => {
      const mockWeatherData = {
        daily: {
          time: ['2025-01-01', '2025-01-02', '2025-01-03'],
          temperature_2m_max: [15, 16, 17],
          temperature_2m_min: [8, 9, 10],
          precipitation_probability_max: [20, 30, 40],
          windspeed_10m_max: [10, 12, 14],
          weathercode: [0, 1, 2]
        }
      };

      axios.get.mockResolvedValueOnce({ data: mockWeatherData });

      const result = await getForecast(51.5074, -0.1278);
      
      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({
        date: '2025-01-01',
        maxTemp: 15,
        minTemp: 8,
        precipitationProbability: 20,
        windSpeed: 10,
        weatherCode: 0
      });
    });

    it('should throw error on API failure', async () => {
      axios.get.mockRejectedValueOnce(new Error('API Error'));

      await expect(getForecast(51.5074, -0.1278))
        .rejects.toThrow('Failed to fetch weather forecast');
    });
  });

  describe('rankActivities', () => {
    it('should rank skiing high for cold snowy weather', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 2, minTemp: -2, precipitationProbability: 80, windSpeed: 15, weatherCode: 71 },
        { date: '2025-01-02', maxTemp: 3, minTemp: -1, precipitationProbability: 70, windSpeed: 12, weatherCode: 73 },
        { date: '2025-01-03', maxTemp: 1, minTemp: -3, precipitationProbability: 90, windSpeed: 18, weatherCode: 75 }
      ];

      const result = rankActivities(forecast);
      
      expect(result[0].activity).toBe('SKIING');
      expect(result[0].score).toBeGreaterThan(30);
    });

    it('should rank outdoor sightseeing high for mild dry weather', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 22, minTemp: 18, precipitationProbability: 5, windSpeed: 8, weatherCode: 0 },
        { date: '2025-01-02', maxTemp: 23, minTemp: 19, precipitationProbability: 0, windSpeed: 10, weatherCode: 1 },
        { date: '2025-01-03', maxTemp: 21, minTemp: 17, precipitationProbability: 10, windSpeed: 7, weatherCode: 2 }
      ];

      const result = rankActivities(forecast);
      
      const outdoor = result.find(r => r.activity === 'OUTDOOR_SIGHTSEEING');
      expect(outdoor.score).toBeGreaterThan(20);
    });

    it('should rank indoor sightseeing high for rainy weather', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 12, minTemp: 8, precipitationProbability: 90, windSpeed: 20, weatherCode: 61 },
        { date: '2025-01-02', maxTemp: 13, minTemp: 9, precipitationProbability: 85, windSpeed: 22, weatherCode: 63 },
        { date: '2025-01-03', maxTemp: 11, minTemp: 7, precipitationProbability: 95, windSpeed: 25, weatherCode: 65 }
      ];

      const result = rankActivities(forecast);
      
      const indoor = result.find(r => r.activity === 'INDOOR_SIGHTSEEING');
      expect(indoor.score).toBeGreaterThan(20);
    });

    it('should rank surfing high for warm windy weather', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 26, minTemp: 22, precipitationProbability: 10, windSpeed: 18, weatherCode: 0 },
        { date: '2025-01-02', maxTemp: 27, minTemp: 23, precipitationProbability: 5, windSpeed: 20, weatherCode: 1 },
        { date: '2025-01-03', maxTemp: 25, minTemp: 21, precipitationProbability: 15, windSpeed: 17, weatherCode: 2 }
      ];

      const result = rankActivities(forecast);
      
      const surfing = result.find(r => r.activity === 'SURFING');
      expect(surfing.score).toBeGreaterThan(20);
    });

    it('should normalize scores to sum to 100', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 20, minTemp: 15, precipitationProbability: 30, windSpeed: 12, weatherCode: 3 }
      ];

      const result = rankActivities(forecast);
      const totalScore = result.reduce((sum, r) => sum + r.score, 0);
      
      expect(totalScore).toBe(100);
    });

    it('should always return 4 activities', () => {
      const forecast = [
        { date: '2025-01-01', maxTemp: 20, minTemp: 15, precipitationProbability: 30, windSpeed: 12, weatherCode: 3 }
      ];

      const result = rankActivities(forecast);
      
      expect(result).toHaveLength(4);
      expect(result.map(r => r.activity)).toContain('SKIING');
      expect(result.map(r => r.activity)).toContain('SURFING');
      expect(result.map(r => r.activity)).toContain('INDOOR_SIGHTSEEING');
      expect(result.map(r => r.activity)).toContain('OUTDOOR_SIGHTSEEING');
    });
  });
});