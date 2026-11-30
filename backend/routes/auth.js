import express from 'express';
import { verifyPassword, generateToken } from '../utils/auth.js';
import {db} from '../config/db.js';

const router=express.Router();

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Log in to AidConnect
 *     tags: [Authentication]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - password
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               password:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Login successful
 *       400:
 *         description: Missing or invalid input
 *       401:
 *         description: Invalid credentials
 *       500:
 *         description: Server error
 */

// Login
router.post('/login',async(req,res,next)=>{
    try{
        const {email,password}=req.body || {};

        //validate inputs
        if(!email || !password ||
            typeof email!=='string' ||
            typeof password!=='string'){
            return res.status(400).json({
                message:'Email and password are required'
            });
        }

        //find the user
        const user=await db.collection('users').findOne({
            email:email.trim().toLowerCase()
        });

        //check email and password
        if(!user || !await verifyPassword(password,user.passwordHash)){
            return res.status(401).json({
                message:'Invalid email or password'
            });
        }

        //generate JWT token
        const token=generateToken(user._id.toString(),user.role);

        //return token and user information
        res.status(200).json({
            token:token,
            user:{
                id:user._id.toString(),
                name:user.name,
                email:user.email,
                role:user.role
            }
        });

    }catch(error){
        next(error);
    }
});

export default router;