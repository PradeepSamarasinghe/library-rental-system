const mongoose = require('mongoose');

let bucket;

const getBucket = () => {
  if (!bucket) {
    bucket = new mongoose.mongo.GridFSBucket(mongoose.connection.db, { bucketName: 'covers' });
  }
  return bucket;
};

const uploadFile = ({ originalname, mimetype, buffer }) =>
  new Promise((resolve, reject) => {
    const stream = getBucket().openUploadStream(originalname, { contentType: mimetype });
    stream.on('error', reject);
    stream.on('finish', () => resolve(stream.id));
    stream.end(buffer);
  });

const deleteFile = async (id) => {
  try {
    await getBucket().delete(id);
  } catch (error) {
    console.error('GridFS delete failed:', error.message);
  }
};

module.exports = { getBucket, uploadFile, deleteFile };