export function validateRequest(zodSchema) {
  return (req, res, next) => {
    const result = zodSchema.safeParse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    if (!result.success) {
      const formatted = result.error.flatten().fieldErrors;
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: formatted,
      });
    }
    req.validated = result.data;
    next();
  };
}

export default validateRequest;
