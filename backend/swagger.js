import swaggerJsdoc from 'swagger-jsdoc';
import { integrationPaths } from './docs/integrationOpenApi.js';
import { catalogPaths } from './docs/catalogOpenApi.js';
import { dashboardPaths } from './docs/dashboardOpenApi.js';
import { homePaths } from './docs/homeOpenApi.js';

const options={
    definition:{
        openapi: '3.0.0',
        paths: { ...homePaths, ...catalogPaths, ...dashboardPaths, ...integrationPaths },
        info:{
            title: 'AidConnect API',
            version: '1.0.0',
            description: 'API documentation for AidConnect'
        },
        components: {
            securitySchemes: {
                bearerAuth:{
                    type: 'http',
                    scheme: 'bearer',
                    bearerFormat: 'JWT'
                }
            }
        }
    },
    apis: ['./routes/*.js']
};

export const swaggerSpec=swaggerJsdoc(options);
