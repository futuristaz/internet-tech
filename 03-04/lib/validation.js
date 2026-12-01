import { readFileSync } from 'fs';
import Ajv from 'ajv';
import addFormats from 'ajv-formats';

const steamSchema = JSON.parse(
  readFileSync(new URL('../schemas/lab2schema.json', import.meta.url), 'utf-8')
);
const SCHEMA_ID = steamSchema.$id;

const ajv = new Ajv({ allErrors: true, strictTypes: false, multipleOfPrecision: 6 });
addFormats(ajv);
ajv.addSchema(steamSchema);

// Same as the schema's Genre definition, except `games` may be empty:
// new genres can be created without games, and only empty genres can be deleted.
const validateGenreSchema = ajv.compile({
  type: 'object',
  properties: {
    id: { $ref: `${SCHEMA_ID}#/definitions/GenreId` },
    games: {
      type: 'array',
      items: { $ref: `${SCHEMA_ID}#/definitions/Game` }
    }
  },
  required: ['id', 'games'],
  additionalProperties: false
});

export function getGenreErrors(genre) {
  return collectErrors(validateGenreSchema, genre);
}

const validateGameSchema = ajv.compile({
  $ref: `${SCHEMA_ID}#/definitions/Game`
});

export function getGameErrors(game) {
  return collectErrors(validateGameSchema, game);
}

const validateDlcSchema = ajv.compile({
  $ref: `${SCHEMA_ID}#/definitions/Dlc`
});

export function getDlcErrors(dlc) {
  return collectErrors(validateDlcSchema, dlc);
}

// Runs a compiled validator; returns null when valid, otherwise a list of
// { path, message }. Errors are read right away, as the next call overwrites them.
function collectErrors(validate, value) {
  if (validate(value)) {
    return null;
  }

  return validate.errors.map((error) => ({
    path: error.instancePath,
    message: error.message
  }));
}
