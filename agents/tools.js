const {
  listCostCodes,
  listCostTypes,
  listUnits,
  createJobtreadCatalogItem,
  jtGraphQL,
} = require('../lib/jobtread');

function requireToken(ctx) {
  if (!ctx.token) {
    return { is_error: true, error: 'JOBTREAD_TOKEN is not set on the server, so JobTread cannot be reached.' };
  }
  return null;
}

const DATA_TOOLS = [
  {
    name: 'jt_list_cost_codes',
    description: 'List the JobTread account\'s cost codes (id + fullName).',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    execute: async (_input, ctx) => {
      const missing = requireToken(ctx);
      if (missing) return missing;
      return { costCodes: await listCostCodes(ctx.token) };
    },
  },
  {
    name: 'jt_list_cost_types',
    description: 'List the JobTread account\'s cost types (id + name).',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    execute: async (_input, ctx) => {
      const missing = requireToken(ctx);
      if (missing) return missing;
      return { costTypes: await listCostTypes(ctx.token) };
    },
  },
  {
    name: 'jt_list_units',
    description: 'List the JobTread account\'s units of measure (id + name).',
    input_schema: { type: 'object', properties: {}, additionalProperties: false },
    execute: async (_input, ctx) => {
      const missing = requireToken(ctx);
      if (missing) return missing;
      return { units: await listUnits(ctx.token) };
    },
  },
  {
    name: 'jt_create_catalog_item',
    description: 'Create a cost item in the JobTread organization catalog. Requires valid costCodeId, costTypeId, and unitId — look those up with jt_list_cost_codes / jt_list_cost_types / jt_list_units first if you don\'t already have them.',
    input_schema: {
      type: 'object',
      properties: {
        name: { type: 'string' },
        description: { type: 'string' },
        unitCost: { type: 'number' },
        unitPrice: { type: 'number' },
        quantity: { type: 'number', default: 1 },
        costCodeId: { type: 'string' },
        costTypeId: { type: 'string' },
        unitId: { type: 'string' },
        isTaxable: { type: 'boolean', default: true },
      },
      required: ['name', 'unitCost', 'unitPrice', 'costCodeId', 'costTypeId', 'unitId'],
    },
    execute: async (input, ctx) => {
      const missing = requireToken(ctx);
      if (missing) return missing;
      try {
        return { created: await createJobtreadCatalogItem(input, ctx.token) };
      } catch (err) {
        return { is_error: true, error: err.message };
      }
    },
  },
  {
    name: 'jt_graphql_query',
    description: 'Execute an arbitrary GraphQL query or mutation against the JobTread API. Use this for anything not already covered by the other jt_* tools — JobTread\'s full schema is broader than what\'s wrapped here. Mutations have real effects on the live account; if a call errors, read the error and adjust rather than guessing repeatedly.',
    input_schema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'A GraphQL query or mutation document' },
        variables: { type: 'object', description: 'Optional GraphQL variables' },
      },
      required: ['query'],
    },
    execute: async (input, ctx) => {
      const missing = requireToken(ctx);
      if (missing) return missing;
      try {
        const data = await jtGraphQL(input.query, input.variables || {}, ctx.token);
        if (data.errors?.length) {
          return { is_error: true, error: data.errors.map((e) => e.message).join('; ') };
        }
        return data.data;
      } catch (err) {
        return { is_error: true, error: err.message };
      }
    },
  },
];

function getToolDefs(names, catalog = DATA_TOOLS) {
  return catalog
    .filter((t) => names.includes(t.name))
    .map(({ name, description, input_schema }) => ({ name, description, input_schema }));
}

function getExecutors(names, catalog = DATA_TOOLS) {
  const map = new Map();
  catalog.filter((t) => names.includes(t.name)).forEach((t) => map.set(t.name, t.execute));
  return map;
}

module.exports = { DATA_TOOLS, getToolDefs, getExecutors };
