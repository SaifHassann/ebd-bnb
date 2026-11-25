import { AppError } from '../utils/AppError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (
      !result.success &&
      source === 'params' &&
      result.error.issues.some((issue) => String(issue.path.at(-1)).toLowerCase().endsWith('id'))
    )
      throw new AppError(400, 'INVALID_ID', 'Expected a valid ObjectId');
    if (!result.success)
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Please check your input',
        result.error.issues.map((issue) => ({
          path: issue.path.join('.'),
          message: issue.message,
        })),
      );
    // Express 5 req.query is a getter; keep parsed input separate.
    req.validated = { ...req.validated, [source]: result.data };
    next();
  };
}
