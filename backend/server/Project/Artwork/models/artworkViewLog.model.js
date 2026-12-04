const mongoose = require('mongoose');
const Schema = mongoose.Schema;

const artworkViewLogSchema = new Schema({
  artworkId: { type: mongoose.Schema.Types.ObjectId, ref: 'Artwork', required: true },
  visitorHash: { type: String, required: true },
  dayKey: { type: String, required: true },
  createdAt: { type: Date, default: Date.now, expires: 172800 }
});

artworkViewLogSchema.index({ artworkId: 1, visitorHash: 1, dayKey: 1 }, { unique: true });

module.exports = mongoose.model('ArtworkViewLog', artworkViewLogSchema, 'ArtworkViewLog');
