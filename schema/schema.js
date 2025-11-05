import { gql } from '@apollo/server';

const typeDefs = gql`
  type GeoFeature {
    id: ID
    name: String
    country: String
    latitude: Float
    longitude: Float
  }

  type WeatherPoint {
    time: String
    temperature: Float
    precipitation: Float
    windSpeed: Float
  }

  type WeatherForecast {
    latitude: Float
    longitude: Float
    timezone: String
    hourly: [WeatherPoint]
  }

  type ActivityScore {
    activity: String
    score: Float
    reason: String
  }

  type Query {
    suggestCities(query: String!, limit: Int = 5): [GeoFeature]
    weather(latitude: Float!, longitude: Float!, days: Int = 3): WeatherForecast
    rankActivities(latitude: Float!, longitude: Float!, days: Int = 3): [ActivityScore]
  }
`;

export default typeDefs;
