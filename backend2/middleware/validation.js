
import Joi from 'joi';

// Base schema for all records
const baseRecordSchema = Joi.object({
  id: Joi.string().uuid().required(),
  created_at: Joi.string().isoDate(),
  updated_at: Joi.string().isoDate(),
  is_deleted: Joi.boolean(),
  conflict_version: Joi.number().integer(),
  server_updated_at: Joi.string().isoDate(),
  local_updated_at: Joi.string().isoDate(),
  needs_sync: Joi.boolean(),
}).unknown(true);

// Schema for the 'schools' table
const schoolSchema = baseRecordSchema.keys({
  name: Joi.string().required(),
  slug: Joi.string().required(),
  plan_code: Joi.string(),
  secret_key: Joi.string(),
});

// Schema for the 'teachers_local' table
const teacherSchema = baseRecordSchema.keys({
  school_id: Joi.string().uuid().required(),
  teacher_code: Joi.string().required(),
  first_name: Joi.string().required(),
  last_name: Joi.string().required(),
  email: Joi.string().email().required(),
  role: Joi.string(),
  approved: Joi.string().valid('0', '1'),
});

const changeSchema = Joi.object({
  type: Joi.string().valid('create', 'update', 'delete').required(),
  table: Joi.string().required(),
  record: Joi.when('table', {
    switch: [
      { is: 'schools', then: schoolSchema },
      { is: 'teachers_local', then: teacherSchema },
    ],
    otherwise: baseRecordSchema,
  }).required(),
});

export const pushChangesSchema = Joi.object({
  changes: Joi.array().items(changeSchema).required(),
});

export function validatePushChanges(req, res, next) {
  const { error } = pushChangesSchema.validate(req.body);
  if (error) {
    return res.status(400).json({ error: error.details[0].message });
  }
  next();
}
