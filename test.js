import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { ApolloServer } from '@apollo/server';
import { readFileSync } from 'fs';
import resolvers from './weatherUtils.js';

const typeDefs = readFileSync('./schema/schema.graphql', 'utf8');

describe('GraphQL API Integration Tests', () => {
  let server;

  beforeAll(async () => {
    server = new ApolloServer({
      typeDefs,
      resolvers,
    });
  });

  afterAll(async () => {
    await server?.stop();
  });

  describe('searchCities Query', () => {
    it('should return cities for valid query', async () => {
      const response = await server.executeOperation({
        query: `
          query SearchCities($query: String!) {
            searchCities(query: $query) {
              name
              country
              latitude
              longitude
            }
          }
        `,
        variables: { query: 'London' }
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.errors).toBeUndefined();
      expect(response.body.singleResult.data.searchCities).toBeInstanceOf(Array);
      
      if (response.body.singleResult.data.searchCities.length > 0) {
        const city = response.body.singleResult.data.searchCities[0];
        expect(city).toHaveProperty('name');
        expect(city).toHaveProperty('country');
        expect(city).toHaveProperty('latitude');
        expect(city).toHaveProperty('longitude');
      }
    });

    it('should return empty array for short query', async () => {
      const response = await server.executeOperation({
        query: `
          query SearchCities($query: String!) {
            searchCities(query: $query) {
              name
            }
          }
        `,
        variables: { query: 'a' }
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.data.searchCities).toEqual([]);
    });
  });

  describe('getCityForecast Query', () => {
    it('should return forecast and rankings for valid city', async () => {
      const response = await server.executeOperation({
        query: `
          query GetCityForecast($city: String!) {
            getCityForecast(city: $city) {
              city {
                name
                country
                latitude
                longitude
              }
              forecast {
                date
                maxTemp
                minTemp
                precipitationProbability
                windSpeed
                weatherCode
              }
              rankedActivities {
                activity
                score
                reason
              }
            }
          }
        `,
        variables: { city: 'London' }
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.errors).toBeUndefined();
      
      const data = response.body.singleResult.data.getCityForecast;
      
      // Check city data
      expect(data.city).toHaveProperty('name');
      expect(data.city).toHaveProperty('country');
      expect(data.city).toHaveProperty('latitude');
      expect(data.city).toHaveProperty('longitude');
      
      // Check forecast data
      expect(data.forecast).toBeInstanceOf(Array);
      expect(data.forecast.length).toBeGreaterThan(0);
      expect(data.forecast[0]).toHaveProperty('date');
      expect(data.forecast[0]).toHaveProperty('maxTemp');
      expect(data.forecast[0]).toHaveProperty('minTemp');
      
      // Check activity rankings
      expect(data.rankedActivities).toBeInstanceOf(Array);
      expect(data.rankedActivities).toHaveLength(4);
      
      const activities = data.rankedActivities.map(a => a.activity);
      expect(activities).toContain('SKIING');
      expect(activities).toContain('SURFING');
      expect(activities).toContain('INDOOR_SIGHTSEEING');
      expect(activities).toContain('OUTDOOR_SIGHTSEEING');
      
      // Check scores sum to 100
      const totalScore = data.rankedActivities.reduce((sum, a) => sum + a.score, 0);
      expect(totalScore).toBe(100);
    }, 10000); // Increased timeout for API calls

    it('should return error for non-existent city', async () => {
      const response = await server.executeOperation({
        query: `
          query GetCityForecast($city: String!) {
            getCityForecast(city: $city) {
              city {
                name
              }
            }
          }
        `,
        variables: { city: 'XYZ123NonexistentCity' }
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.errors).toBeDefined();
      expect(response.body.singleResult.errors[0].message).toContain('City not found');
    });
  });

  describe('Schema Validation', () => {
    it('should reject query with missing required arguments', async () => {
      const response = await server.executeOperation({
        query: `
          query {
            searchCities {
              name
            }
          }
        `
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.errors).toBeDefined();
    });

    it('should handle invalid field requests', async () => {
      const response = await server.executeOperation({
        query: `
          query SearchCities($query: String!) {
            searchCities(query: $query) {
              name
              invalidField
            }
          }
        `,
        variables: { query: 'London' }
      });

      expect(response.body.kind).toBe('single');
      expect(response.body.singleResult.errors).toBeDefined();
    });
  });
});