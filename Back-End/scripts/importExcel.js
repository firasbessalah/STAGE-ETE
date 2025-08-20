const mongoose = require('mongoose');
const XLSX = require('xlsx');
const path = require('path');
const fs = require('fs');
const Program = require('../Models/Program');

mongoose.connect('mongodb+srv://firasbessalah:ScqHAsmx4LA2Cv6V@cluster0.eizupev.mongodb.net/', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
}).then(() => {
  console.log('✅ Connecté à MongoDB');
  importAllExcelFiles();
}).catch(err => {
  console.error('❌ Erreur connexion MongoDB', err);
});

async function importAllExcelFiles() {
  const dataFolder = path.join(__dirname, '../Data');
  
  try {
    // Lire tous les fichiers dans le dossier Data
    const files = fs.readdirSync(dataFolder).filter(file => file.endsWith('.xlsx'));
    
    if (files.length === 0) {
      console.log('ℹ️ Aucun fichier Excel trouvé dans le dossier Data');
      return;
    }

    // Traiter chaque fichier Excel
    for (const file of files) {
      console.log(`\nTraitement du fichier : ${file}`);
      await processExcelFile(path.join(dataFolder, file));
    }

    console.log('\n✅ Importation terminée pour tous les fichiers');
  } catch (err) {
    console.error('❌ Erreur lors de la lecture des fichiers:', err);
  } finally {
    mongoose.disconnect();
  }
}

async function processExcelFile(filePath) {
  try {
    const workbook = XLSX.readFile(filePath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Get all rows from column A
    const rows = [];
    let rowNum = 1;
    while (true) {
      const cell = worksheet[`A${rowNum}`];
      if (!cell) break;
      rows.push(cell.v);
      rowNum++;
    }

    if (rows.length === 0) {
      console.warn(`⚠️ Aucune donnée trouvée dans le fichier ${path.basename(filePath)}`);
      return;
    }

    // First row is headers
    const headers = rows[0].split(',').map(h => h.trim());
    
    // Process data rows
    const programs = [];
    for (let i = 1; i < rows.length; i++) {
      const values = rows[i].split(',');
      const programData = {};
      
      headers.forEach((header, index) => {
        programData[header] = values[index] ? values[index].trim() : '';
      });

      // Ensure required field is present
      if (!programData.Programme) {
        console.warn(`⚠️ Ligne ${i} ignorée - Champ 'Programme' manquant dans ${path.basename(filePath)}`);
        continue;
      }

      programs.push(programData);
    }

    if (programs.length > 0) {
        await Program.collection.drop();
      await Program.insertMany(programs);
      console.log(`✔ ${programs.length} programmes importés depuis ${path.basename(filePath)}`);
    } else {
      console.warn(`⚠️ Aucun programme valide trouvé dans ${path.basename(filePath)}`);
    }
  } catch (err) {
    console.error(`❌ Erreur lors du traitement du fichier ${path.basename(filePath)}:`, err.message);
  }
}