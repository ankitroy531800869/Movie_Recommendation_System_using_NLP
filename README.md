# MovieMatch - Movie Recommendation System

MovieMatch is a movie discovery and recommendation application that combines **Natural Language Processing (NLP)** with real-time movie information from the [The Movie Database (TMDB)](https://www.themoviedb.org/).

The application allows users to search for movies, explore trending titles, and discover similar movies through content-based filtering using **TF-IDF and Cosine Similarity**.

It also integrates the TMDB API to provide genre-based recommendations and real-time movie information.

## Features

- **Movie Search:** Search movies with live TMDB search suggestions.
- **Content-Based Recommendations:** Discover similar movies using TF-IDF vectorization and cosine similarity.
- **Genre-Based Recommendations:** Explore movies belonging to the selected movie's genre using the TMDB Discover API.
- **Trending Movies:** Browse currently trending movies.
- **Movie Categories:** Explore popular, top-rated, now-playing, and upcoming movies.
- **Movie Details:** View movie descriptions, posters, ratings, release dates, genres, and backdrops.
- **Match Scores:** See similarity scores for recommended movies.
- **Modern UI:** Responsive dark-themed user interface.
- **API Status:** Health and API connection status indicators.
- **Accessibility:** Keyboard-friendly navigation and ARIA-supported search suggestions.

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | HTML5, CSS3, JavaScript |
| Backend | Python, FastAPI, Uvicorn |
| Machine Learning / NLP | Scikit-learn, TF-IDF Vectorizer |
| Similarity Measurement | Cosine Similarity |
| Data Processing | Pandas, NumPy, SciPy |
| External API | TMDB REST API |
| HTTP Client | HTTPX |
| Environment Management | Python-dotenv |
| Model Storage | Pickle |

## Project Structure

```text
MovieMatch/
│
├── index.html              # Frontend page structure
├── style.css               # Responsive interface styling
├── script.js               # Frontend interactions and API calls
│
├── main.py                 # FastAPI backend and API endpoints
│
├── Movies.ipynb            # Dataset preprocessing and model development
├── movies_metadata.csv     # Original movie metadata
│
├── df.pkl                  # Processed movie DataFrame
├── indices.pkl             # Movie title-to-index mapping
├── tfidf.pkl               # Trained TF-IDF vectorizer
├── tfidf_matrix.pkl        # Precomputed TF-IDF feature matrix
│
├── requirements.txt        # Python dependencies
├── .env                    # TMDB API key (not committed)
├── .gitignore              # Git ignored files
│
└── README.md               # Project documentation
```

## How It Works

MovieMatch uses a content-based filtering approach to recommend movies based on their textual descriptions and metadata.

### 1. Data Preprocessing

Movie metadata is processed using the `Movies.ipynb` notebook.

The following information is combined:

- Movie overview
- Genres
- Tagline

This creates a combined textual representation of each movie.

### 2. TF-IDF Vectorization

The combined movie descriptions are converted into numerical feature vectors using the **TF-IDF (Term Frequency-Inverse Document Frequency)** algorithm.

TF-IDF assigns importance to words based on their frequency in a movie's description and their distribution across the dataset.

### 3. Cosine Similarity

Cosine similarity measures the similarity between the vector representations of movies.

Movies with higher cosine similarity scores are considered more similar and are ranked accordingly.

### 4. FastAPI Backend

The FastAPI backend handles:

- Movie searches
- Movie information retrieval
- TF-IDF-based recommendations
- Genre-based recommendations
- Communication with the TMDB API

### 5. Frontend Integration

The JavaScript frontend communicates with the FastAPI backend and displays:

- Movie information
- Posters and backdrops
- Similar movie recommendations
- Genre-based recommendations
- Trending and popular movies

## Installation and Setup

### Prerequisites

Make sure you have the following installed:

- Python 3.9 or later
- pip
- Git
- A modern web browser
- A TMDB account and API key

### Step 1: Clone the Repository

```bash
git clone https://github.com/<your-username>/<your-repository>.git

cd <your-repository>
```

### Step 2: Create a Virtual Environment

**Windows:**

```bash
python -m venv .venv

.venv\Scripts\activate
```

**macOS / Linux:**

```bash
python3 -m venv .venv

source .venv/bin/activate
```

### Step 3: Install Dependencies

```bash
pip install -r requirements.txt
```

### Step 4: Configure Environment Variables

Obtain your API key from [TMDB](https://www.themoviedb.org/).

Create a `.env` file in the project root directory.

Add the following:

```env
TMDB_API_KEY=your_tmdb_api_key
```

**Important:** Never upload your `.env` file or expose your API key publicly.

## Running the Application

MovieMatch consists of a FastAPI backend and a frontend built using HTML, CSS, and JavaScript.

### Step 1: Start the Backend

Run the following command from the project root:

```bash
uvicorn main:app --reload
```

The backend will start at:

| Service | URL |
|---|---|
| Application | http://127.0.0.1:8000 |
| API Documentation | http://127.0.0.1:8000/docs |
| Health Check | http://127.0.0.1:8000/health |

### Step 2: Start the Frontend

Open another terminal in the project directory and run:

```bash
python -m http.server 5500
```

Open your browser and navigate to:

```text
http://127.0.0.1:5500/index.html
```

**Note:** The frontend currently communicates with the backend at `http://127.0.0.1:8000`.

If you change the backend host or port, update the `API_BASE` variable in `script.js` accordingly.

## API Endpoints

The FastAPI backend exposes the following endpoints:

| HTTP Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Checks API availability |
| GET | `/home` | Retrieves movies by category |
| GET | `/tmdb/search` | Searches movies using TMDB |
| GET | `/movie/id/{tmdb_id}` | Retrieves movie details using TMDB ID |
| GET | `/movie/search` | Returns movie details and both recommendation types |
| GET | `/recommend/tfidf` | Generates TF-IDF-based recommendations |
| GET | `/recommend/genre` | Generates genre-based recommendations |

### Example API Requests

**Search for a movie and retrieve recommendations:**

```text
GET /movie/search?query=Inception&tfidf_top_n=12&genre_limit=12
```

**Get TF-IDF recommendations:**

```text
GET /recommend/tfidf?title=Toy%20Story&top_n=10
```

**Browse trending movies:**

```text
GET /home?category=trending&limit=24
```

**Search movies through TMDB:**

```text
GET /tmdb/search?query=dark%20knight&page=1
```

Interactive API documentation is available through Swagger UI:

```text
http://127.0.0.1:8000/docs
```

## Rebuilding the Recommendation Model

The precomputed model files are included in the repository.

If you want to regenerate the recommendation data:

1. Open `Movies.ipynb` using Jupyter Notebook or VS Code.
2. Make sure the movie metadata CSV file is available.
3. Update the dataset path if necessary.
4. Execute all notebook cells in order.
5. Verify that the following files are regenerated:

```text
df.pkl
indices.pkl
tfidf.pkl
tfidf_matrix.pkl
```

6. Restart the FastAPI backend.

## Troubleshooting

### 1. TMDB API Key Missing

If the backend reports that `TMDB_API_KEY` is missing:

- Make sure the `.env` file exists in the project root.
- Verify that the variable is named `TMDB_API_KEY`.
- Ensure that the API key is valid.
- Restart the FastAPI server.

### 2. Frontend Shows API Offline

- Verify that the FastAPI backend is running.
- Open `http://127.0.0.1:8000/health`.
- Check the `API_BASE` variable in `script.js`.
- Check browser console errors.
- Verify that the backend CORS configuration allows requests from the frontend origin.

### 3. No Story-Based Recommendations

TF-IDF recommendations depend on the locally processed movie dataset.

If a movie is not available in the dataset, story-based recommendations might not be generated for that title.

TMDB-based genre recommendations may still work.

### 4. Movie Posters or Details Are Missing

- Verify your TMDB API key.
- Check your internet connection.
- Ensure TMDB API requests are working.
- Check the backend logs for errors.

## Machine Learning Concepts Used

| Concept | Purpose |
|---|---|
| Content-Based Filtering | Recommends movies based on their content |
| TF-IDF | Converts textual descriptions into numerical feature vectors |
| Cosine Similarity | Measures similarity between movie vectors |
| Feature Extraction | Extracts meaningful information from movie metadata |
| Ranking | Sorts recommendations based on similarity scores |

## Acknowledgements

- [The Movie Database (TMDB)](https://www.themoviedb.org/) for providing movie metadata, posters, ratings, and movie information.
- [Scikit-learn](https://scikit-learn.org/) for TF-IDF vectorization and machine learning utilities.
- [FastAPI](https://fastapi.tiangolo.com/) for providing the backend API framework.

**Disclaimer:** This project uses the TMDB API but is not endorsed, certified, or otherwise approved by TMDB.

#   M o v i e _ R e c o m m e n d a t i o n _ S y s t e m _ u s i n g _ N L P  
 #   M o v i e _ R e c o m m e n d a t i o n _ S y s t e m _ u s i n g _ N L P  
 