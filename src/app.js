// Configura Express: CORS, lectura de JSON y rutas.
import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import swaggerDocument from './config/swagger.js';
import healthRoute from './route/health.route.js';
import authRoute from './route/auth.route.js';
import usuarioRoute from './route/usuario.route.js';
import citaRoute from './route/cita.route.js';
import servicioRoute from './route/servicio.route.js';
import nutricionistaRoute from './route/nutricionista.route.js';
import reporteRoute from './route/reporte.route.js';
import contactoRoute from './route/contacto.route.js';
import pacienteRoute from './route/paciente.route.js';

import fs from 'fs';
import * as yaml from 'js-yaml';

// Suma al Swagger del equipo los endpoints de autenticación, usuarios y health (docs/openapi.yaml).
const docAuth = yaml.load(fs.readFileSync(new URL('../docs/openapi.yaml', import.meta.url), 'utf8'));
for (const [ruta, def] of Object.entries(docAuth.paths)) {
  if (/^\/(auth|usuarios|health|reportes|contacto|pacientes)/.test(ruta)) swaggerDocument.paths['/api' + ruta] ??= def;
}
const comp = swaggerDocument.components ?? {};
swaggerDocument.components = {
  ...comp,
  schemas: { ...docAuth.components.schemas, ...(comp.schemas ?? {}) },
  responses: { ...docAuth.components.responses, ...(comp.responses ?? {}) },
  securitySchemes: { ...docAuth.components.securitySchemes, ...(comp.securitySchemes ?? {}) },
};
swaggerDocument.tags = [...docAuth.tags.filter((t) => ['Health', 'Auth', 'Usuarios', 'Reportes', 'Contacto', 'Ficha clínica'].includes(t.name)), ...(swaggerDocument.tags ?? [])];

// Swagger prueba los endpoints en este mismo servidor, sin importar su IP.
swaggerDocument.servers = [{ url: '/', description: 'Backend NutriVida (esta instancia)' }];

const app = express();

app.use(cors({ origin: process.env.CORS_ORIGINS.split(',') })); // solo el frontend permitido
app.use(express.json()); // lee el cuerpo JSON de las solicitudes

app.use('/api/health', healthRoute);
app.use('/api/auth', authRoute);
app.use('/api/usuarios', usuarioRoute);
app.use('/api/citas', citaRoute);
app.use('/api/servicios', servicioRoute);
app.use('/api/nutricionistas', nutricionistaRoute);
app.use('/api/reportes', reporteRoute);
app.use('/api/contacto', contactoRoute);
app.use('/api/pacientes', pacienteRoute);
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));



// Si la ruta no existe: 404
app.use((req, res) => res.status(404).json({ error: 'Recurso no encontrado' }));

// Errores inesperados: responde en JSON sin mostrar detalles internos del servidor.
// Express sabe que es un manejador de errores porque recibe 4 parámetros.
app.use((error, req, res, next) => {
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'El cuerpo de la solicitud no es un JSON válido.' });
  }
  console.error(error);
  res.status(500).json({ error: 'Error interno del servidor.' });
});

export default app;
