# AI-Based Secure SCADA Smart Water System

Industrial-grade smart water SCADA simulation with D3 cyber defense:

- `Detection`: rule-based anomaly detection for unsafe values, spikes, and rapid edits
- `Deception`: silent redirection of hacker sessions into a decoy SCADA dashboard
- `Defense`: SAFE MODE automation, system lock, safe-value restoration, alerting, and audit logs

## Stack

- Frontend: HTML5, CSS3, Vanilla JavaScript, Chart.js, Socket.io client
- Backend: Node.js, Express.js, Socket.io
- Database: MongoDB with Mongoose
- Security: JWT, bcrypt, RBAC, rate limiting, session timeout, input validation

## Default Accounts

- Admin: `admin / Admin@123`
- Operator: `operator / Operator@123`
- Hidden hacker portal: `/hacker-login`
- Hacker: `hacker / Shadow@123`

## Run

1. Create `.env` from [.env.example](/F:/D3/.env.example)
2. Install dependencies: `npm install`
3. Start MongoDB locally
4. Run the app: `npm start`
5. Open `http://localhost:3000`

## Key Flows

- Admin dashboard: live telemetry, critical alerts, SAFE MODE, reset, log clear, PDF export, print
- Operator dashboard: live telemetry, SCADA parameter control, freeze during attacks
- Hacker simulation: authentic-looking operator experience until anomaly detection silently diverts into decoy mode
- AI defense: 30-second admin response window before autonomous SAFE MODE activation
