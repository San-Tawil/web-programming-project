export const homePaths = {
  '/api/home': { get: { tags: ['Homepage'], summary: 'Public homepage counts and three latest published listings',
    responses: { 200: { description: 'data contains opportunities and summary (listings, causes, regions)' },
      500: { description: 'The request could not be completed' } } } },
};
