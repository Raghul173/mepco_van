import { IDataService } from './IDataService';
import { MockDataService } from './MockDataService';

/**
 * Phase 1 uses MockDataService (in-memory demo store).
 * Phase 2 will swap this factory to return SupabaseDataService
 * without changing UI screens or business hooks.
 */
let activeService: IDataService = new MockDataService();

export function getDataService(): IDataService {
  return activeService;
}

export function resetDemoDataService(): IDataService {
  activeService = new MockDataService();
  return activeService;
}
