const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const path = require("path");

const app = express();

app.use(express.json());
app.use(cors());
app.use(express.static("public"));

mongoose.connect("mongodb://127.0.0.1:27017/shadowSystem")
.then(()=>console.log("MongoDB Connected"))
.catch(err=>console.log(err));

/* ================== MODEL ================== */
const UserSchema = new mongoose.Schema({
    username: { type: String, unique: true },
    password: String,
    xp: { type: Number, default: 0 },
    level: { type: Number, default: 1 },
    leetcode: { type: String, default: "" }   
});

const User = mongoose.model("User", UserSchema);

const CodeSchema = new mongoose.Schema({
    userId: String,
    title: String,
    code: String,
    createdAt: { type: Date, default: Date.now }
});

const Code = mongoose.model("Code", CodeSchema);


/* ================== REGISTER ================== */
app.post("/register", async (req,res)=>{
    const {username,password} = req.body;

    if(!username || !password)
        return res.json({error:"All fields required"});

    const existing = await User.findOne({username});
    if(existing)
        return res.json({error:"Username already exists"});

    const hashed = await bcrypt.hash(password,10);
    const user = new User({username,password:hashed});
    await user.save();

    res.json({message:"Registered successfully"});
});

/* ================== LOGIN ================== */
app.post("/login", async (req,res)=>{
    const {username,password} = req.body;

    const user = await User.findOne({username});
    if(!user)
        return res.json({error:"User not found"});

    const valid = await bcrypt.compare(password,user.password);
    if(!valid)
        return res.json({error:"Wrong password"});

    const token = jwt.sign(
        {id:user._id},
        "shadowSecret",
        {expiresIn:"1d"}
    );

    res.json({token});
});

/* ================== AUTH MIDDLEWARE ================== */
function verifyToken(req,res,next){
    const token = req.headers.authorization;

    if(!token)
        return res.json({error:"Access denied"});

    try{
        const decoded = jwt.verify(token,"shadowSecret");
        req.userId = decoded.id;
        next();
    }catch{
        return res.json({error:"Invalid token"});
    }
}

/* ================== PROFILE ================== */
app.get("/profile", verifyToken, async (req,res)=>{
    const user = await User.findById(req.userId).select("-password");
    res.json(user);
});

/* ================== ADD XP ================== */
app.post("/add-xp", verifyToken, async (req,res)=>{
    const user = await User.findById(req.userId);

    user.xp += 50;

    if(user.xp >= 100){
        user.level++;
        user.xp = 0;
    }

    await user.save();
    res.json(user);
});

/* ================== START SERVER ================== */
app.listen(5000, ()=>{
    console.log("🔥 Server running at http://localhost:5000");
});

app.post("/upload-code", verifyToken, async (req,res)=>{

    const {title,code} = req.body;

    const newCode = new Code({
        userId:req.userId,
        title,
        code
    });

    await newCode.save();

    res.json({message:"Code saved"});
});

app.get("/codes", verifyToken, async (req,res)=>{

    const codes = await Code.find({userId:req.userId})
    .sort({createdAt:-1});

    res.json(codes);
});

function showRankUp(){

const div=document.getElementById("rankUp");

div.classList.add("show");

setTimeout(()=>{
div.classList.remove("show");
},2000);

}

const axios = require("axios");

app.get("/leetcode/:username", async (req,res)=>{
    try{

        const query = {
            query: `
            query getUserProfile($username: String!) {
              matchedUser(username: $username) {
                submitStatsGlobal {
                  acSubmissionNum {
                    difficulty
                    count
                  }
                }
              }
            }`,
            variables:{ username:req.params.username }
        };

        const response = await axios.post(
            "https://leetcode.com/graphql",
            query,
            { headers:{ "Content-Type":"application/json" } }
        );

        res.json(response.data);

    }catch(err){
        res.json({error:"Failed to fetch"});
    }
});

app.post("/set-leetcode", verifyToken, async (req,res)=>{

    const { leetcode } = req.body;

    const user = await User.findById(req.userId);

    user.leetcode = leetcode;

    await user.save();

    res.json({message:"LeetCode profile saved"});
});