import swaggerJsdoc from 'swagger-jsdoc';
import {catalogPaths} from './docs/catalogOpenApi.js';

const options={
    definition:{
        openapi: '3.0.0',
        paths: catalogPaths,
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
