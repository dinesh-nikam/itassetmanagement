const express = require('express');
const router = express.Router();
const Material = require('../models/Material');
const auth = require('../middleware/auth');

// Get all materials
router.get('/', auth, async (req, res) => {
  try {
    const materials = await Material.findAll(req.query);
    res.json(materials);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get material by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const material = await Material.findById(req.params.id);
    if (!material) {
      return res.status(404).json({ message: 'Material not found' });
    }
    res.json(material);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new material
router.post('/', auth, async (req, res) => {
  try {
    const material = await Material.create(req.body, req.user.id);
    res.status(201).json(material);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update material
router.put('/:id', auth, async (req, res) => {
  try {
    const material = await Material.update(req.params.id, req.body, req.user.id);
    if (!material) {
      return res.status(404).json({ message: 'Material not found' });
    }
    res.json(material);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Soft delete material
router.delete('/:id', auth, async (req, res) => {
  try {
    const result = await Material.softDelete(req.params.id, req.user.id);
    if (!result) {
      return res.status(404).json({ message: 'Material not found' });
    }
    res.json({ message: 'Material deleted successfully', material: result });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Restore deleted material
router.post('/:id/restore', auth, async (req, res) => {
  try {
    const material = await Material.restore(req.params.id, req.user.id);
    if (!material) {
      return res.status(404).json({ message: 'Deleted material not found' });
    }
    res.json({ message: 'Material restored successfully', material });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark as received
router.patch('/:id/receive', auth, async (req, res) => {
  try {
    const material = await Material.markAsReceived(req.params.id, req.user.id);
    if (!material) {
      return res.status(404).json({ message: 'Material not found' });
    }
    res.json(material);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

module.exports = router;