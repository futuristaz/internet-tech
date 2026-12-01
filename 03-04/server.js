import express from 'express';
import { readFileSync } from 'fs';
import swaggerUi from 'swagger-ui-express';
import { parse } from 'yaml';
import {
  errorHandler,
  notFound,
  requireJsonAccept,
  requireJsonBody
} from './lib/http.js';
import allGameRoutes from './routes/allGames.js';
import dlcRoutes from './routes/dlc.js';
import gameRoutes from './routes/games.js';
import genreRoutes from './routes/genres.js';

const app = express();
const PORT = 3000;
const openApiDocument = parse(
  readFileSync(new URL('./openapi.yaml', import.meta.url), 'utf8')
);

app.use(express.json());
app.use(express.static('public'));

app.get('/openapi.json', (req, res) => {
  res.json(openApiDocument);
});

app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(openApiDocument));

// Header checks apply to the API only, not to the docs or static files
app.use('/api', requireJsonAccept, requireJsonBody);
app.use('/api/genres', genreRoutes);
app.use('/api/genres/:genreId/games', gameRoutes);
app.use('/api/genres/:genreId/games/:gameId/dlc', dlcRoutes);
app.use('/api/games', allGameRoutes);

// Must come after all routes
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
