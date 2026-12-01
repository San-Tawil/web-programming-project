import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import {connectDB} from './config/db.js';
import {logger} from './middleware/logger.js';
import {errorHandler} from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import { catalog } from './routes/catalog.js';
import { dashboard } from './routes/dashboard.js';
import filesRoutes from './routes/files.js';
import { home } from './routes/home.js';
import listingsRoutes from './routes/listings.js';
import registerRoutes from './routes/register.js';
import swaggerUi from 'swagger-ui-express';
import {swaggerSpec} from './swagger.js';

dotenv.config();

const app=express();
const PORT=process.env.PORT || 5000;

app.use(logger);
app.use(cors());
app.use(express.json());

//test route
app.get('/',(req,res) => {
    res.send('AidConnect API is running');
});


app.use('/api/auth',authRoutes);
app.use('/api/auth',registerRoutes);
app.use('/api/listings', listingsRoutes);
app.use('/api/files', filesRoutes);
app.use('/api',catalog);
app.use('/api', home);
app.use('/api', dashboard);

//swagger documentation
app.use('/api-docs',swaggerUi.serve,swaggerUi.setup(swaggerSpec));

app.use(errorHandler);

connectDB().then(()=>{
    app.listen(PORT,()=>{
        console.log(`Server running at http://localhost:${PORT}`);
    });
}).catch(error=>{
    console.error('Database connection failed:',error.message);
});
