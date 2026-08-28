# Insight Hub

A modern full-stack web application for creating, managing, and analyzing notes with AI-powered features and analytics. Built with React, Express.js, and MongoDB.

## Features

- **User Authentication**: Secure JWT-based authentication with password hashing
- **Notes Management**: Create, read, update, and delete notes with a rich editor
- **AI Integration**: AI-powered features for note enhancement and summarization
- **Analytics Dashboard**: Track and visualize your notes and usage patterns
- **Rate Limiting**: Protected API endpoints with rate limiting
- **Request Validation**: Input validation using Zod schema validation
- **Responsive Design**: Mobile-friendly UI built with React and Tailwind CSS
- **Docker Support**: Containerized deployment with Docker and Docker Compose

## Project Structure

```
insight-hub/
├── backend/                 # Express.js server
│   ├── src/
│   │   ├── controllers/    # Route controllers (auth, notes, AI, analytics)
│   │   ├── routes/         # API routes
│   │   ├── middleware/     # Auth, error handling, rate limiting
│   │   ├── models/         # Data models
│   │   ├── config/         # Database and environment config
│   │   ├── utils/          # Utility functions
│   │   └── server.js       # Main server file
│   ├── prisma/
│   │   ├── schema.prisma   # Database schema
│   │   └── seed.js         # Seed database with initial data
│   └── package.json
├── frontend/                # React + Vite application
│   ├── src/
│   │   ├── components/     # Reusable React components
│   │   ├── pages/          # Page components
│   │   ├── hooks/          # Custom React hooks
│   │   ├── api/            # API client
│   │   ├── utils/          # Utility functions
│   │   └── main.jsx        # Entry point
│   └── package.json
├── docker-compose.yml      # Docker services configuration
├── Dockerfile              # Backend container build
├── nginx.conf              # Nginx reverse proxy config
└── package.json            # Root package.json
```

## Prerequisites

- **Node.js** (v18 or higher)
- **npm** or **yarn** package manager
- **MongoDB** (for database)
- **Docker** and **Docker Compose** (optional, for containerized deployment)

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd insight-hub
```

### 2. Install Dependencies

Install root dependencies:
```bash
npm install
```

Dependencies are automatically installed for both backend and frontend through the root package.json.

### 3. Environment Configuration

Create a `.env` file in the `backend/` directory:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database
DATABASE_URL="mongodb://localhost:27017/insight-hub"

# JWT
JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRY=7d

# AI Service (if applicable)
AI_API_KEY=your_ai_api_key_here

# CORS
CORS_ORIGIN=http://localhost:5173
```

Create a `.env` file in the `frontend/` directory (if needed):

```env
VITE_API_URL=http://localhost:5000/api
```

## Running the Application

### Development Mode (Both Backend & Frontend)

Run both servers concurrently from the root directory:

```bash
npm run dev
```

This will start:
- **Backend**: http://localhost:5000
- **Frontend**: http://localhost:5173

### Backend Only

```bash
npm run dev:backend
```

Backend runs on `http://localhost:5000`

### Frontend Only

```bash
npm run dev:frontend
```

Frontend runs on `http://localhost:5173`

### Production Build

```bash
npm run build
```

This builds the frontend for production. Use with:

```bash
npm start
```

## Database

### Initialize Database

Set up Prisma and sync with MongoDB:

```bash
npm run db:generate
npm run db:push
```

### Seed Database

Populate the database with initial data:

```bash
npm run db:seed
```

### Run Migrations

```bash
npm run db:migrate
```

## Docker Deployment

### Build and Run with Docker Compose

```bash
docker-compose up --build
```

This will:
- Build the backend container
- Start MongoDB service
- Run the backend on port 5000
- Serve the frontend through Nginx on port 80

### Access the Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost/api

## API Endpoints

### Authentication
- `POST /api/auth/register` - Register a new user
- `POST /api/auth/login` - Login user
- `POST /api/auth/logout` - Logout user

### Notes
- `GET /api/notes` - Get all notes (protected)
- `POST /api/notes` - Create a new note (protected)
- `GET /api/notes/:id` - Get a specific note (protected)
- `PUT /api/notes/:id` - Update a note (protected)
- `DELETE /api/notes/:id` - Delete a note (protected)

### AI Features
- `POST /api/ai/enhance` - Enhance note content with AI (protected)
- `POST /api/ai/summarize` - Summarize note content (protected)

### Analytics
- `GET /api/analytics/summary` - Get analytics summary (protected)
- `GET /api/analytics/trends` - Get usage trends (protected)

## Frontend Pages

- **Login** (`/login`) - User authentication
- **Dashboard** (`/dashboard`) - Main dashboard with overview
- **Notes Workspace** (`/workspace`) - Note editor and manager
- **Note Editor** (`/notes/:id`) - Individual note editing
- **Analytics** (`/analytics`) - Usage analytics and insights

## Key Technologies

### Backend
- **Express.js** - Web framework
- **Prisma** - ORM for MongoDB
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB driver
- **JWT** - Authentication tokens
- **bcryptjs** - Password hashing
- **Zod** - Schema validation
- **CORS** - Cross-origin resource sharing

### Frontend
- **React 18** - UI framework
- **Vite** - Build tool
- **React Router** - Routing
- **Tailwind CSS** - Styling
- **Recharts** - Analytics charts

## Development Workflow

1. Start development servers: `npm run dev`
2. Backend hot-reloads on file changes (uses `--watch` flag)
3. Frontend hot-reloads via Vite
4. Make changes and test in browser at http://localhost:5173

## Error Handling

The application includes comprehensive error handling:
- Request validation with Zod
- Error middleware for consistent error responses
- Rate limiting to prevent abuse
- Protected routes requiring JWT authentication

## Contributing

1. Create a feature branch: `git checkout -b feature/your-feature`
2. Commit changes: `git commit -am 'Add feature'`
3. Push to branch: `git push origin feature/your-feature`
4. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For issues or questions, please open an issue on the repository or contact the development team.

---

**Last Updated**: 2026-08-28
