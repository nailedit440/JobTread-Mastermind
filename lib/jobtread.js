const axios = require('axios');

// ── JobTread GraphQL client ─────────────────────────────────────────────────

async function jtGraphQL(query, variables, token) {
  const res = await axios.post(
    'https://app.jobtread.com/graphql',
    { query, variables },
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      timeout: 15000,
    }
  );
  return res.data;
}

// ── Known-good operations ───────────────────────────────────────────────────

const LIST_COST_CODES = `query { costCodes(input: {}) { results { id fullName } } }`;
const LIST_COST_TYPES = `query { costTypes(input: {}) { results { id name } } }`;
const LIST_UNITS      = `query { units(input: {}) { results { id name } } }`;

async function listCostCodes(token) {
  const data = await jtGraphQL(LIST_COST_CODES, {}, token);
  if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join('; '));
  return data.data?.costCodes?.results || [];
}

async function listCostTypes(token) {
  const data = await jtGraphQL(LIST_COST_TYPES, {}, token);
  if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join('; '));
  return data.data?.costTypes?.results || [];
}

async function listUnits(token) {
  const data = await jtGraphQL(LIST_UNITS, {}, token);
  if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join('; '));
  return data.data?.units?.results || [];
}

async function getJobtreadMeta(token) {
  const [costCodes, costTypes, units] = await Promise.all([
    listCostCodes(token),
    listCostTypes(token),
    listUnits(token),
  ]);
  return { costCodes, costTypes, units };
}

async function createJobtreadCatalogItem(item, token) {
  const mutation = `
    mutation CreateCatalogItem($input: CreateOrganizationCostItemInput!) {
      createOrganizationCostItem(input: $input) { id name }
    }
  `;
  const variables = {
    input: {
      name:        item.name,
      description: item.description || '',
      unitCost:    parseFloat(item.unitCost)  || 0,
      unitPrice:   parseFloat(item.unitPrice) || 0,
      quantity:    parseFloat(item.quantity)  || 1,
      costCodeId:  item.costCodeId,
      costTypeId:  item.costTypeId,
      unitId:      item.unitId,
      isTaxable:   item.isTaxable !== false,
    },
  };
  const data = await jtGraphQL(mutation, variables, token);
  if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join('; '));
  return data.data.createOrganizationCostItem;
}

module.exports = {
  jtGraphQL,
  LIST_COST_CODES,
  LIST_COST_TYPES,
  LIST_UNITS,
  listCostCodes,
  listCostTypes,
  listUnits,
  getJobtreadMeta,
  createJobtreadCatalogItem,
};
