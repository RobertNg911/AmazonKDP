/**
 * Unit tests for KDP Scraper CSV parsing logic
 */

import { describe, it, expect } from 'vitest';
import { parseKDPCSV, getMockKdpSales, KdpSale } from '../data/kdp-scraper';

// Test fixtures: mock CSV data
const mockKdpCSV = `ASIN,Title,Units,Royalty,Date,Marketplace
B0ABC1,Ultimate Journal,45,112.50,2026-05-10,amazon.com
B0DEF2,Gratitude Planner,32,89.60,2026-05-10,amazon.com
B0GHI3,Bible Study Journal,28,76.80,2026-05-10,amazon.com`;

const mockKdpCSVWithQuotes = `ASIN,Title,Units,Royalty,Date,Marketplace
B0ABC1,"The Ultimate Journal, Premium Edition",45,112.50,2026-05-10,amazon.com
B0DEF2,Gratitude Planner,32,89.60,2026-05-10,amazon.com`;

const mockKdpCSVWithMissingFields = `ASIN,Title,Units,Date
B0ABC1,Journal,10,2026-05-10`;

describe('KDP Scraper', () => {
  describe('parseKDPCSV', () => {
    it('should parse valid CSV and return structured KdpSale[]', () => {
      const result = parseKDPCSV(mockKdpCSV);
      
      expect(result).toHaveLength(3);
      expect(result[0]).toEqual({
        asin: 'B0ABC1',
        title: 'Ultimate Journal',
        units: 45,
        royalty: 112.50,
        date: '2026-05-10',
        marketplace: 'amazon.com'
      });
    });
    
    it('should handle quoted fields with commas', () => {
      const result = parseKDPCSV(mockKdpCSVWithQuotes);
      
      expect(result).toHaveLength(2);
      expect(result[0].title).toBe('The Ultimate Journal, Premium Edition');
    });
    
    it('should handle missing/empty fields gracefully', () => {
      const result = parseKDPCSV(mockKdpCSVWithMissingFields);
      
      expect(result).toHaveLength(1);
      expect(result[0].royalty).toBe(0);
      expect(result[0].marketplace).toBe('amazon.com');
    });
    
    it('should return empty array for empty CSV', () => {
      const emptyCSV = '';
      const result = parseKDPCSV(emptyCSV);
      
      expect(result).toHaveLength(0);
    });
    
    it('should return empty array for CSV with only header', () => {
      const headerOnly = 'ASIN,Title,Units';
      const result = parseKDPCSV(headerOnly);
      
      expect(result).toHaveLength(0);
    });
  });
  
  describe('getMockKdpSales', () => {
    it('should return 5 mock records', () => {
      const result = getMockKdpSales();
      
      expect(result).toHaveLength(5);
      expect(result[0]).toHaveProperty('asin');
      expect(result[0]).toHaveProperty('units');
      expect(result[0]).toHaveProperty('royalty');
    });
    
    it('should have valid numeric values', () => {
      const result = getMockKdpSales();
      
      for (const sale of result) {
        expect(typeof sale.units).toBe('number');
        expect(typeof sale.royalty).toBe('number');
        expect(sale.units).toBeGreaterThan(0);
      }
    });
  });
});