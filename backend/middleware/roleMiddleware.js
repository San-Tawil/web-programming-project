export const roleMiddleware=(...allowedRoles)=>{
    return (req,res,next)=>{
        //check if the user has an allowed role
        if(!req.user || !allowedRoles.includes(req.user.role)){
            return res.status(403).json({
                message:'Access denied'
            });
        }
        next();
    };
};