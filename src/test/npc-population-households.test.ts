import { describe, expect, it } from "vitest";
import { buildNpcPopulation, NPC_POPULATION } from "@/game/npc-population";
import {
  createDefaultNpcHouseholdState,
  createLocalNpcHouseholdRepository,
  createMemoryNpcHouseholdRepository,
  findNpcHousehold,
  findNpcResidence,
  findNpcResidentialCompound,
  NPC_HOUSEHOLD_CAPACITY,
  NPC_HOUSEHOLD_STORAGE_KEY,
  LEGACY_NPC_HOUSEHOLD_STORAGE_KEY,
  LEGACY_V4_NPC_HOUSEHOLD_STORAGE_KEY,
  LEGACY_V3_NPC_HOUSEHOLD_STORAGE_KEY,
  validateNpcHouseholdState,
  type NpcHouseholdStorage,
} from "@/game/npc-population-households";

function memoryStorage(): NpcHouseholdStorage & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

describe("frontend NPC household registry", () => {
  it("assigns every generated resident exactly once within their home district", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    const generated = NPC_POPULATION.filter((npc) => npc.source === "generated");
    const assignments = state.households.flatMap((household) => household.memberNpcIds);

    expect(assignments).toHaveLength(generated.length);
    expect(new Set(assignments).size).toBe(generated.length);
    expect(validateNpcHouseholdState(state, NPC_POPULATION)).toBe(true);
    expect(state.ownedProperties).toEqual([]);
    expect(state.npcBudgets).toHaveLength(generated.length);
    expect(state.npcInventories).toHaveLength(generated.length);
    expect(state.npcInventories.every((inventory) => inventory.items.length === 0)).toBe(true);
    expect(state.npcBudgets.every((budget) => budget.income === 0 && budget.expenses === 0)).toBe(true);
    expect(state.compounds).toHaveLength(state.households.length);
    expect(state.compounds.every((compound) => compound.placement === "unplaced" && compound.scene === null)).toBe(true);
    expect(state.compounds.every((compound) => compound.residenceIds.length === 1)).toBe(true);
    for (const household of state.households) {
      expect(household.memberNpcIds.length).toBeLessThanOrEqual(NPC_HOUSEHOLD_CAPACITY);
      expect(household.memberNpcIds.length).toBeGreaterThan(0);
      expect(household.memberNpcIds.every((id) =>
        generated.find((npc) => npc.id === id)?.homeDistrictId === household.districtId,
      )).toBe(true);
    }
  });

  it("keeps IDs and assignments stable when the population grows", () => {
    const initial = createDefaultNpcHouseholdState(buildNpcPopulation(100));
    const expanded = createDefaultNpcHouseholdState(buildNpcPopulation(120));
    const assignments = (state: ReturnType<typeof createDefaultNpcHouseholdState>) =>
      new Map(state.households.flatMap((household) =>
        household.memberNpcIds.map((id) => [id, household.id] as const),
      ));

    const before = assignments(initial);
    const after = assignments(expanded);
    for (const [npcId, householdId] of before) expect(after.get(npcId)).toBe(householdId);
  });

  it("does not treat logical residences as physical homes or rest stations", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    expect(state.residences.every((residence) =>
      residence.placement === "unplaced" && residence.scene === null && residence.restStations.length === 0 &&
      !!state.compounds.find((compound) => compound.id === residence.compoundId && compound.districtId === residence.districtId),
    )).toBe(true);
    const household = state.households[0]!;
    expect(findNpcHousehold(state, household.memberNpcIds[0]!)).toEqual(household);
    const residence = findNpcResidence(state, household.residenceId);
    expect(residence?.householdId).toBe(household.id);
    expect(findNpcResidentialCompound(state, residence!.compoundId)?.residenceIds).toContain(residence!.id);
  });

  it("rejects duplicate, missing, cross-district, over-capacity and dangling assignments", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    const first = state.households[0]!;
    const second = state.households.find((household) => household.districtId !== first.districtId)!;
    const duplicateMember = {
      ...state,
      households: state.households.map((household, index) =>
        index === 1 ? { ...household, memberNpcIds: [...household.memberNpcIds, first.memberNpcIds[0]!] } : household,
      ),
    };
    const missingMember = {
      ...state,
      households: state.households.map((household, index) =>
        index === 0 ? { ...household, memberNpcIds: household.memberNpcIds.slice(1) } : household,
      ),
    };
    const wrongDistrict = {
      ...state,
      households: state.households.map((household, index) =>
        index === 0 ? { ...household, districtId: second.districtId } : household,
      ),
    };
    const tooLarge = {
      ...state,
      households: state.households.map((household, index) =>
        index === 0 ? { ...household, memberNpcIds: [...household.memberNpcIds, ...second.memberNpcIds] } : household,
      ),
    };
    const wrongCompoundDistrict = {
      ...state,
      residences: state.residences.map((residence, index) =>
        index === 0 ? { ...residence, compoundId: state.compounds.find((compound) => compound.districtId !== residence.districtId)!.id } : residence,
      ),
    };
    const dangling = {
      ...state,
      households: state.households.map((household, index) =>
        index === 0 ? { ...household, residenceId: "missing-residence" } : household,
      ),
    };

    for (const invalid of [duplicateMember, missingMember, wrongDistrict, wrongCompoundDistrict, tooLarge, dangling]) {
      expect(validateNpcHouseholdState(invalid, NPC_POPULATION)).toBe(false);
    }
  });

  it("persists through a repository contract without coupling callers to localStorage", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    const persisted = {
      ...state,
      npcBudgets: state.npcBudgets.map((budget, index) =>
        index === 0 ? { ...budget, cash: budget.cash + 500, lastMinute: 45, eventIdsAtLastMinute: ["fixture-event"] } : budget,
      ),
      npcInventories: state.npcInventories.map((inventory, index) =>
        index === 0 ? { ...inventory, items: [{
          itemId: "fixture-item", name: "Fixture Item", quantity: 1, maxStack: 5, stackable: true,
        }] } : inventory,
      ),
      npcShopStockPurchases: [{ offerId: "fixture-offer", quantity: 2 }],
    };
    const memory = createMemoryNpcHouseholdRepository();
    memory.save(persisted);
    expect(memory.load()).toEqual(persisted);

    const storage = memoryStorage();
    const local = createLocalNpcHouseholdRepository(storage, NPC_POPULATION);
    local.save(persisted);
    expect(storage.getItem(NPC_HOUSEHOLD_STORAGE_KEY)).not.toBeNull();
    expect(local.load()).toEqual(persisted);
  });


  it("migrates valid v3 household data to v6 without changing household assignments", () => {
    const original = createDefaultNpcHouseholdState(NPC_POPULATION);
    const { ownedProperties: _ownedProperties, npcBudgets: _npcBudgets, npcInventories: _npcInventories, npcShopStockPurchases: _npcShopStockPurchases, ...v3State } = original;
    const legacy = { ...v3State, schemaVersion: 3 };
    const storage = memoryStorage();
    storage.setItem(LEGACY_V3_NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify(legacy));

    const repository = createLocalNpcHouseholdRepository(storage, NPC_POPULATION);
    const migrated = repository.load();

    expect(migrated).not.toBeNull();
    expect(migrated?.schemaVersion).toBe(6);
    expect(migrated?.households).toEqual(original.households);
    expect(migrated?.compounds).toEqual(original.compounds);
    expect(migrated?.residences).toEqual(original.residences);
    expect(migrated?.ownedProperties).toEqual([]);
    expect(migrated?.npcBudgets).toEqual(original.npcBudgets);
    expect(JSON.parse(storage.getItem(NPC_HOUSEHOLD_STORAGE_KEY)!).schemaVersion).toBe(6);
    expect(storage.getItem(LEGACY_V3_NPC_HOUSEHOLD_STORAGE_KEY)).not.toBeNull();
  });

 
  it("migrates v4 property ownership and household assignments while seeding NPC budgets", () => {
    const original = createDefaultNpcHouseholdState(NPC_POPULATION);
    const household = original.households[0]!;
    const property = {
      id: "npc-property:legacy-lot",
      ownerType: "npc-household" as const,
      householdId: household.id,
      lotId: "legacy-lot",
      districtId: household.districtId,
      houseTypeId: "duplex" as const,
      purchasePriceMinor: 1_820_000,
      purchasedAtMinute: 120,
    };
    const { npcBudgets: _npcBudgets, npcInventories: _npcInventories, npcShopStockPurchases: _npcShopStockPurchases, ...withoutBudgets } = {
      ...original,
      ownedProperties: [property],
    };
    const legacy = { ...withoutBudgets, schemaVersion: 4 };
    const storage = memoryStorage();
    storage.setItem(LEGACY_V4_NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify(legacy));
    const migrated = createLocalNpcHouseholdRepository(storage, NPC_POPULATION).load();

    expect(migrated?.schemaVersion).toBe(6);
    expect(migrated?.households).toEqual(original.households);
    expect(migrated?.ownedProperties).toEqual([property]);
    expect(migrated?.npcBudgets).toEqual(original.npcBudgets);
    expect(storage.getItem(LEGACY_V4_NPC_HOUSEHOLD_STORAGE_KEY)).not.toBeNull();
  });

  it("migrates v5 balances and properties while adding an empty NPC goods inventory", () => {
    const original = createDefaultNpcHouseholdState(NPC_POPULATION);
    const { npcInventories: _npcInventories, npcShopStockPurchases: _npcShopStockPurchases, ...v5State } = original;
    const legacy = { ...v5State, schemaVersion: 5 };
    const storage = memoryStorage();
    storage.setItem(LEGACY_NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify(legacy));
    const migrated = createLocalNpcHouseholdRepository(storage, NPC_POPULATION).load();
    expect(migrated?.schemaVersion).toBe(6);
    expect(migrated?.npcBudgets).toEqual(original.npcBudgets);
    expect(migrated?.ownedProperties).toEqual(original.ownedProperties);
    expect(migrated?.npcInventories).toHaveLength(original.npcBudgets.length);
    expect(migrated?.npcInventories.every((inventory) => inventory.items.length === 0)).toBe(true);
    expect(migrated?.npcShopStockPurchases).toEqual([]);
  });

  it("rejects duplicate or invalid NPC stock reservations and inventory entries", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    expect(validateNpcHouseholdState({
      ...state,
      npcShopStockPurchases: [
        { offerId: "offer-1", quantity: 1 },
        { offerId: "offer-1", quantity: 2 },
      ],
    }, NPC_POPULATION)).toBe(false);
    expect(validateNpcHouseholdState({
      ...state,
      npcInventories: state.npcInventories.map((inventory, index) =>
        index === 0 ? { ...inventory, items: [{
          itemId: "invalid", name: "Invalid", quantity: 2, maxStack: 1, stackable: false,
        }] } : inventory,
      ),
    }, NPC_POPULATION)).toBe(false);
  });

  it("rejects incomplete, duplicated, or invalid persisted NPC budgets", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    expect(validateNpcHouseholdState({
      ...state,
      npcBudgets: state.npcBudgets.slice(1),
    }, NPC_POPULATION)).toBe(false);
    expect(validateNpcHouseholdState({
      ...state,
      npcBudgets: [state.npcBudgets[0], state.npcBudgets[0], ...state.npcBudgets.slice(2)],
    }, NPC_POPULATION)).toBe(false);
    expect(validateNpcHouseholdState({
      ...state,
      npcBudgets: state.npcBudgets.map((budget, index) =>
        index === 0 ? { ...budget, cash: -1 } : budget,
      ),
    }, NPC_POPULATION)).toBe(false);
  });

  it("validates NPC-owned properties against household and lot ownership", () => {
    const state = createDefaultNpcHouseholdState(NPC_POPULATION);
    const household = state.households[0]!;
    const property = {
      id: "npc-property:lot-1",
      ownerType: "npc-household" as const,
      householdId: household.id,
      lotId: "lot-1",
      districtId: household.districtId,
      houseTypeId: "duplex" as const,
      purchasePriceMinor: 1_820_000,
      purchasedAtMinute: 120,
    };
    expect(validateNpcHouseholdState({ ...state, ownedProperties: [property] }, NPC_POPULATION)).toBe(true);
    expect(validateNpcHouseholdState({
      ...state, ownedProperties: [{ ...property, districtId: "not-the-household-district" }],
    }, NPC_POPULATION)).toBe(false);
    expect(validateNpcHouseholdState({
      ...state, ownedProperties: [property, { ...property, id: "another-id" }],
    }, NPC_POPULATION)).toBe(false);
    expect(validateNpcHouseholdState({
      ...state, ownedProperties: [{ ...property, householdId: "missing-household" }],
    }, NPC_POPULATION)).toBe(false);
  });

  it("fails closed for malformed or incompatible stored data", () => {
    const storage = memoryStorage();
    storage.setItem(NPC_HOUSEHOLD_STORAGE_KEY, "{not-json");
    const repository = createLocalNpcHouseholdRepository(storage, NPC_POPULATION);
    expect(repository.load()).toBeNull();

    expect(() => repository.save({ schemaVersion: 999 } as never)).toThrow(TypeError);
    storage.setItem(NPC_HOUSEHOLD_STORAGE_KEY, JSON.stringify({ schemaVersion: 999 }));
    expect(repository.load()).toBeNull();
  });
});
