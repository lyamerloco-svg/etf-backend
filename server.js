// server.js - ETF Matcher Backend
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const app = express();

// Abilita CORS per il frontend
app.use(cors());
app.use(express.json());

// Database ETF mappings (USA -> Ireland)
const ETF_MAPPINGS = {
    'SPY': { ireland: 'CSPX', index: 'S&P 500', correlation: 0.998 },
    'QQQ': { ireland: 'EQQQ', index: 'NASDAQ-100', correlation: 0.997 },
    'VTI': { ireland: 'VUSA', index: 'Total Market', correlation: 0.985 },
    'VOO': { ireland: 'VUAA', index: 'S&P 500', correlation: 0.999 },
    'IWM': { ireland: 'IUSN', index: 'Russell 2000', correlation: 0.892 }
};

// Dati simulati per i prezzi (in produzione useresti Yahoo Finance)
const PRICE_DATA = {
    'SPY': {
        price: 452.67,
        change: 2.34,
        changePercent: 0.52,
        name: 'SPDR S&P 500 ETF Trust',
        expense: '0.09%',
        aum: '$478.2B',
        dividend: '1.32%'
    },
    'CSPX': {
        price: 450.23,
        change: 2.41,
        changePercent: 0.54,
        name: 'iShares Core S&P 500 UCITS ETF',
        expense: '0.07%',
        aum: '€62.4B',
        dividend: '1.45%'
    },
    'QQQ': {
        price: 384.92,
        change: 4.18,
        changePercent: 1.10,
        name: 'Invesco QQQ Trust',
        expense: '0.20%',
        aum: '$198.5B',
        dividend: '0.58%'
    },
    'EQQQ': {
        price: 382.45,
        change: 4.22,
        changePercent: 1.12,
        name: 'Invesco EQQQ Nasdaq-100 UCITS ETF',
        expense: '0.30%',
        aum: '€8.9B',
        dividend: '0.62%'
    },
    'VTI': {
        price: 223.45,
        change: 1.87,
        changePercent: 0.84,
        name: 'Vanguard Total Stock Market ETF',
        expense: '0.03%',
        aum: '$312.8B',
        dividend: '1.48%'
    },
    'VUSA': {
        price: 82.34,
        change: 0.68,
        changePercent: 0.83,
        name: 'Vanguard S&P 500 UCITS ETF',
        expense: '0.07%',
        aum: '€41.3B',
        dividend: '1.52%'
    },
    'VOO': {
        price: 415.82,
        change: 3.21,
        changePercent: 0.78,
        name: 'Vanguard S&P 500 ETF',
        expense: '0.03%',
        aum: '$389.7B',
        dividend: '1.41%'
    },
    'VUAA': {
        price: 412.15,
        change: 3.18,
        changePercent: 0.78,
        name: 'Vanguard S&P 500 UCITS ETF (Acc)',
        expense: '0.07%',
        aum: '€38.2B',
        dividend: 'Acc'
    },
    'IWM': {
        price: 198.34,
        change: -1.23,
        changePercent: -0.62,
        name: 'iShares Russell 2000 ETF',
        expense: '0.19%',
        aum: '$68.4B',
        dividend: '1.28%'
    },
    'IUSN': {
        price: 195.67,
        change: -1.18,
        changePercent: -0.60,
        name: 'iShares MSCI World Small Cap UCITS ETF',
        expense: '0.35%',
        aum: '€2.1B',
        dividend: '1.45%'
    }
};

// ROUTE 1: Health check - verifica che il server funzioni
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'healthy', 
        timestamp: new Date().toISOString(),
        message: 'ETF Matcher Backend is running!',
        cache: { prices: Object.keys(PRICE_DATA).length, static: 0 }
    });
});

// ROUTE 2: Confronta ETF USA vs Ireland
app.get('/api/etf/compare/:ticker', (req, res) => {
    const { ticker } = req.params;
    const upperTicker = ticker.toUpperCase();
    
    // Verifica se l'ETF esiste nel nostro database
    if (!ETF_MAPPINGS[upperTicker]) {
        return res.status(404).json({ 
            error: 'ETF not found',
            available: Object.keys(ETF_MAPPINGS)
        });
    }

    const mapping = ETF_MAPPINGS[upperTicker];
    const usData = PRICE_DATA[upperTicker];
    const ieData = PRICE_DATA[mapping.ireland];

    // Calcola i risparmi fiscali
    const investmentAmount = 100000; // €100k
    const dividendYield = 0.02; // 2% media
    const annualDividends = investmentAmount * dividendYield;
    const usTax = annualDividends * 0.41; // 41% tasse USA
    const ieTax = annualDividends * 0.26; // 26% tasse Ireland
    const annualSavings = usTax - ieTax;

    // Costruisci la risposta
    res.json({
        usa: {
            ticker: upperTicker,
            name: usData.name,
            price: usData.price.toFixed(2),
            change: usData.change.toFixed(2),
            changePercent: usData.changePercent.toFixed(2),
            expenseRatio: usData.expense,
            aum: usData.aum,
            dividendYield: usData.dividend,
            taxRate: 41
        },
        ireland: {
            ticker: mapping.ireland,
            name: ieData.name,
            price: ieData.price.toFixed(2),
            change: ieData.change.toFixed(2),
            changePercent: ieData.changePercent.toFixed(2),
            expenseRatio: ieData.expense,
            aum: ieData.aum,
            dividendYield: ieData.dividend,
            taxRate: 26
        },
        comparison: {
            correlation: mapping.correlation,
            index: mapping.index,
            taxSavings: {
                annualSavings: annualSavings.toFixed(0),
                percentage: ((annualSavings / usTax) * 100).toFixed(1),
                usTax: usTax.toFixed(0),
                ieTax: ieTax.toFixed(0)
            },
            recommendation: annualSavings > 0 ? 'Switch to Ireland' : 'Keep USA'
        },
        timestamp: new Date().toISOString()
    });
});

// WebSocket Server per aggiornamenti real-time
const WebSocket = require('ws');
const wss = new WebSocket.Server({ port: 3002 });

console.log('🔌 WebSocket server starting on port 3002...');

wss.on('connection', (ws) => {
    console.log('📱 New WebSocket client connected');
    
    ws.on('message', (message) => {
        try {
            const data = JSON.parse(message);
            
            if (data.type === 'subscribe') {
                console.log('📊 Client subscribed to:', data.tickers);
                
                // Invia aggiornamenti prezzi ogni 5 secondi
                const interval = setInterval(() => {
                    if (ws.readyState === WebSocket.OPEN) {
                        const updates = data.tickers.map(ticker => {
                            const baseData = PRICE_DATA[ticker];
                            if (baseData) {
                                // Simula piccole variazioni di prezzo
                                const variation = (Math.random() - 0.5) * 2;
                                const newPrice = baseData.price + variation;
                                
                                return {
                                    ticker,
                                    price: newPrice.toFixed(2),
                                    change: variation.toFixed(2),
                                    changePercent: ((variation / baseData.price) * 100).toFixed(2),
                                    volume: Math.floor(Math.random() * 1000000),
                                    timestamp: new Date().toISOString()
                                };
                            }
                            return null;
                        }).filter(u => u !== null);
                        
                        ws.send(JSON.stringify({
                            type: 'price_update',
                            data: updates
                        }));
                        
                        console.log('📈 Sent price update for', updates.length, 'tickers');
                    } else {
                        clearInterval(interval);
                    }
                }, 5000); // Aggiorna ogni 5 secondi
                
                // Invia prima risposta immediata
                ws.send(JSON.stringify({
                    type: 'subscribed',
                    message: 'Successfully subscribed to price updates'
                }));
            }
        } catch (error) {
            console.error('WebSocket message error:', error);
        }
    });
    
    ws.on('close', () => {
        console.log('📴 WebSocket client disconnected');
    });
    
    ws.on('error', (error) => {
        console.error('WebSocket error:', error);
    });
});

// Avvia il server HTTP
const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
    console.log(`
╔═══════════════════════════════════════════════════════╗
║                                                       ║
║   🚀 ETF Matcher Backend is running!                 ║
║                                                       ║
║   API Server:  http://localhost:${PORT}              ║
║   WebSocket:   ws://localhost:3002                   ║
║                                                       ║
║   Test endpoints:                                     ║
║   • Health:    http://localhost:${PORT}/api/health   ║
║   • Compare:   http://localhost:${PORT}/api/etf/compare/SPY ║
║                                                       ║
║   Press Ctrl+C to stop the server                    ║
║                                                       ║
╚═══════════════════════════════════════════════════════╗
    `);
});