const mongoose = require('mongoose');

const mongo_url = "mongodb+srv://firasbessalah:ScqHAsmx4LA2Cv6V@cluster0.eizupev.mongodb.net/";

mongoose.connect(mongo_url).then(() => {
    console.log('MongoDB Connected');
}).catch((err) => {
    console.log('MongoDB Connection Error: ', err);
})