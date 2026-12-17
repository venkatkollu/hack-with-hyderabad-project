const fs = require("fs");
const path = require("path");
const seed = require("../data/seedData");

const file = path.join(__dirname, "../data/db.json");

function load() {
  if (!fs.existsSync(file)) save(structuredClone(seed));
  return JSON.parse(fs.readFileSync(file, "utf8"));
}
function save(db) {
  fs.writeFileSync(file, JSON.stringify(db, null, 2));
}

module.exports = { load, save, seed };
