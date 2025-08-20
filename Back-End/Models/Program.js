const mongoose = require('mongoose');

const ProgramSchema = new mongoose.Schema({
Université: String,
  Programme: String ,
  Partenaire: String,
  Destination: String,
  Pays: String,
  "Type de mobilité": String,
  Durée: String,
  Conditions: String,
  "Langue requise": String,
  "Deadline candidature": String,
  Contact: String
});

module.exports = mongoose.model('Program', ProgramSchema);
