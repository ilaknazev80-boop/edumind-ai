import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dbDir = path.resolve(here, '../../database');
const load = (name) => JSON.parse(fs.readFileSync(path.join(dbDir, `${name}.json`), 'utf8'));

export const db = {
  students: load('students'), teachers: load('teachers'), subjects: load('subjects'),
  grades: load('grades'), attendance: load('attendance'), behavior: load('behavior'),
  activities: load('activities'), participations: load('participations')
};
