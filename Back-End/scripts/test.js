const mongoose = require('mongoose');
const Program = require('../Models/Program');


async function testRead() {
  await mongoose.connect('mongodb+srv://firasbessalah:ScqHAsmx4LA2Cv6V@cluster0.eizupev.mongodb.net/');

  const docs = await Program.find({}).limit(5);
  console.log(docs);

  await mongoose.disconnect();
}

testRead();
