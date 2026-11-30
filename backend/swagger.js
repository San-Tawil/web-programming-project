import swaggerJsdoc from 'swagger-jsdoc';

const options={
    definition:{
        openapi: '3.0.0',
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