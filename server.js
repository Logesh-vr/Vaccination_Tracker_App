const express = require('express');
const fs = require('fs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Save vaccination data
app.post('/submit', (req, res) => {
  fs.readFile('data.json', 'utf8', (err, data) => {
    let records = [];

    if (!err && data) {
      try {
        records = JSON.parse(data);
      } catch (e) {
        console.error('Invalid JSON format in data.json');
      }
    }

    // Add new record
    records.push(req.body);

    fs.writeFile('data.json', JSON.stringify(records, null, 2), (err) => {
      if (err) {
        return res.status(500).json({ error: 'Could not save data' });
      }
      res.json({ message: 'Data saved successfully' });
    });
  });
});

// Get vaccination summary
app.get('/summary', (req, res) => {
  fs.readFile('data.json', 'utf8', (err, data) => {
    if (err) {
      return res.status(500).json({ error: 'Could not read data file' });
    }

    let records = [];
    try {
      records = JSON.parse(data);
    } catch (e) {
      return res.status(500).json({ error: 'Invalid JSON format' });
    }

    const vaccineSummary = {};
    const doseSummary = {};
    const areaDoseSummary = {};

    records.forEach(r => {
      vaccineSummary[r.vaccine] = (vaccineSummary[r.vaccine] || 0) + 1;
      doseSummary[r.dose] = (doseSummary[r.dose] || 0) + 1;

      if (!areaDoseSummary[r.area]) {
        areaDoseSummary[r.area] = {};
      }
      areaDoseSummary[r.area][r.dose] = (areaDoseSummary[r.area][r.dose] || 0) + 1;
    });

    res.json({ vaccineSummary, doseSummary, areaDoseSummary });
  });
});

// --- Reminder System ---
const remindersFile = 'reminders.json';

// Fetch all reminders
app.get('/reminders', (req, res) => {
  fs.readFile(remindersFile, 'utf8', (err, data) => {
    if (err) return res.json([]);
    try {
      res.json(JSON.parse(data));
    } catch {
      res.json([]);
    }
  });
});

// Add new reminder
app.post('/reminders', (req, res) => {
  const { name, dueDate } = req.body;
  if (!name || !dueDate) {
    return res.status(400).json({ error: 'Name and due date required' });
  }

  fs.readFile(remindersFile, 'utf8', (err, data) => {
    let reminders = [];
    if (!err) {
      try {
        reminders = JSON.parse(data);
      } catch {
        reminders = [];
      }
    }

    reminders.push({ name, dueDate });
    fs.writeFile(remindersFile, JSON.stringify(reminders, null, 2), err => {
      if (err) {
        return res.status(500).json({ error: 'Failed to save reminder' });
      }
      res.json({ success: true });
    });
  });
});

// Fetch live official vaccination stats from MoHFW/COVID19India
const fetch = require('node-fetch');

app.get('/official-stats', async (req, res) => {
  try {
    // Example API - You can replace with MoHFW or Data.gov.in
    const apiUrl = 'https://api.covid19india.org/data.json';
    const apiRes = await fetch(apiUrl);
    const json = await apiRes.json();

    const totalData = json.statewise.find(s => s.state === 'Total');

    res.json({
      totalCases: totalData.confirmed,
      totalRecovered: totalData.recovered,
      totalDeaths: totalData.deaths,
      lastUpdated: totalData.lastupdatedtime
    });
  } catch (err) {
    console.error('Error fetching official stats:', err);
    res.status(500).json({ error: 'Failed to fetch official stats' });
  }
});

const fetch = require('node-fetch');

app.get('/official-vaccine-stats', async (req, res) => {
  try {
    // Unofficial COVID19India API provides total vaccination counts
    const apiUrl = 'https://api.covid19india.org/data.json';
    const apiRes = await fetch(apiUrl);
    const json = await apiRes.json();
    const totalData = json.statewise.find(s => s.state === 'Total');

    res.json({
      totalDosesAdministered: totalData.deltaconfirmed | 0 ? totalData.confirmed : 'N/A', // fallback
      totalVaccinated: totalData.confirmed,
      lastUpdated: totalData.lastupdatedtime
    });
  } catch (err) {
    console.error('Error fetching official vaccine stats:', err);
    res.status(500).json({ error: 'Failed to fetch official stats' });
  }
});

const https = require('https');

app.get('/official-vaccine-stats', (req, res) => {
  const apiUrl = 'https://api.cowin.gov.in/api/v1/reports/v2/getPublicReports?state_id=&district_id=&date=';

  https.get(apiUrl, (resp) => {
    let data = '';

    resp.on('data', (chunk) => {
      data += chunk;
    });

    resp.on('end', () => {
      try {
        const parsedData = JSON.parse(data);
        const totalDoses = parsedData.topBlock.vaccination.total;
        res.json({ totalDoses });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Invalid API response format' });
      }
    });

  }).on('error', (err) => {
    console.error('Error fetching API:', err);
    res.status(500).json({ error: 'Unable to fetch official data' });
  });
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
