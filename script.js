// ============================================
// WEATHER DASHBOARD - ASYNC/AWAIT & REST API
// ============================================

class WeatherDashboard {
    constructor() {
        // Configuration
        this.apiBaseUrl = 'https://api.openweathermap.org/data/2.5/weather';
        this.apiKey = 'demo'; // For demo purposes - replace with actual API key
        this.recentSearches = [];
        this.lastQuery = '';
        this.updateInterval = null;

        // DOM Elements
        this.searchForm = document.getElementById('searchForm');
        this.cityInput = document.getElementById('cityInput');
        this.weatherDisplay = document.getElementById('weatherDisplay');
        this.emptyState = document.getElementById('emptyState');
        this.loadingState = document.getElementById('loadingState');
        this.errorState = document.getElementById('errorState');
        this.errorMessage = document.getElementById('errorMessage');
        this.retryBtn = document.getElementById('retryBtn');
        this.recentSearchesSection = document.getElementById('recentSearchesSection');
        this.recentList = document.getElementById('recentList');

        // Initialize
        this.init();
    }

    // ============================================
    // INITIALIZATION
    // ============================================

    init() {
        this.setupEventListeners();
        this.loadRecentSearches();
        this.renderRecentSearches();
        this.showEmptyState();
        console.log('Weather Dashboard initialized');
    }

    setupEventListeners() {
        this.searchForm.addEventListener('submit', (e) => this.handleSearch(e));
        this.retryBtn.addEventListener('click', () => this.retryLastSearch());
    }

    // ============================================
    // SEARCH FUNCTIONALITY
    // ============================================

    async handleSearch(e) {
        e.preventDefault();
        const city = this.cityInput.value.trim();

        if (!city) {
            this.showErrorState('Please enter a city name');
            return;
        }

        this.lastQuery = city;
        this.cityInput.value = '';
        await this.fetchWeatherData(city);
    }

    async retryLastSearch() {
        if (this.lastQuery) {
            await this.fetchWeatherData(this.lastQuery);
        }
    }

    // ============================================
    // FETCH DATA - ASYNC/AWAIT
    // ============================================

    async fetchWeatherData(city) {
        try {
            // Show loading state
            this.showLoadingState();

            // Validate input
            if (!this.isValidCity(city)) {
                throw new Error('Invalid city name. Please use letters only.');
            }

            // Construct API URL with parameters
            const url = new URL(this.apiBaseUrl);
            url.searchParams.append('q', city);
            url.searchParams.append('units', 'metric');
            url.searchParams.append('appid', this.apiKey);

            console.log('Fetching weather data for:', city);

            // Fetch data with async/await
            const response = await this.fetchWithTimeout(url.toString(), 10000);

            // Check response status
            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(this.parseApiError(response.status, errorData));
            }

            // Parse JSON response
            const weatherData = await response.json();

            // Validate and transform data
            const transformedData = this.transformWeatherData(weatherData);

            // Update UI with weather data
            this.displayWeatherData(transformedData);

            // Add to recent searches
            this.addRecentSearch(city);

            // Hide other states
            this.hideAllStates();
            this.weatherDisplay.style.display = 'flex';

            console.log('Weather data loaded successfully:', transformedData);

        } catch (error) {
            console.error('Error fetching weather data:', error);
            this.showErrorState(error.message);
        }
    }

    // Custom fetch with timeout
    async fetchWithTimeout(url, timeout = 10000) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), timeout);

        try {
            const response = await fetch(url, { signal: controller.signal });
            clearTimeout(timeoutId);
            return response;
        } catch (error) {
            clearTimeout(timeoutId);
            if (error.name === 'AbortError') {
                throw new Error('Request timeout. Network took too long to respond.');
            }
            throw error;
        }
    }

    // ============================================
    // ERROR HANDLING
    // ============================================

    parseApiError(status, errorData) {
        const errorMap = {
            400: 'Bad request. Please check your input.',
            401: 'Invalid API key. Cannot authenticate with weather service.',
            404: 'City not found. Please check the spelling and try again.',
            429: 'Too many requests. Please wait a moment and try again.',
            500: 'Weather service error. Please try again later.',
            502: 'Service temporarily unavailable. Please try again.',
            503: 'Weather service is unavailable. Please try again later.',
            504: 'Gateway timeout. Please check your connection.'
        };

        return errorMap[status] || `Error: ${errorData?.message || 'Unknown error occurred'}`;
    }

    handleNetworkError(error) {
        if (error instanceof TypeError) {
            return 'Network error. Check your internet connection and try again.';
        }
        if (error.name === 'AbortError') {
            return 'Request timeout. Please try again.';
        }
        return error.message || 'An unknown error occurred.';
    }

    // ============================================
    // DATA TRANSFORMATION
    // ============================================

    transformWeatherData(data) {
        try {
            // Extract and validate nested JSON structure
            const {
                name = 'Unknown',
                sys: { country = 'UN', sunrise = 0, sunset = 0 } = {},
                coord: { lat = 0, lon = 0 } = {},
                main: {
                    temp = 0,
                    feels_like = 0,
                    temp_min = 0,
                    temp_max = 0,
                    pressure = 0,
                    humidity = 0
                } = {},
                wind: { speed = 0, deg = 0 } = {},
                clouds: { all = 0 } = {},
                visibility = 0,
                weather: weatherArray = []
            } = data;

            const weatherMain = weatherArray[0] || {};
            const { main = 'Unknown', description = '', icon = '01d' } = weatherMain;

            // Transform data into usable format
            return {
                city: name,
                country: country,
                latitude: lat,
                longitude: lon,
                temperature: Math.round(temp),
                feelsLike: Math.round(feels_like),
                tempMin: Math.round(temp_min),
                tempMax: Math.round(temp_max),
                humidity: humidity,
                pressure: pressure,
                windSpeed: speed,
                windDeg: deg,
                cloudiness: all,
                visibility: Math.round(visibility / 1000),
                description: description,
                weatherMain: main,
                icon: icon,
                sunrise: sunrise,
                sunset: sunset,
                timestamp: new Date()
            };
        } catch (error) {
            console.error('Error transforming weather data:', error);
            throw new Error('Failed to parse weather data. Invalid response format.');
        }
    }

    // ============================================
    // UI RENDERING
    // ============================================

    displayWeatherData(data) {
        try {
            // Update main weather information
            this.updateElement('cityName', `${data.city}, ${data.country}`);
            this.updateElement('countryCode', data.country);
            this.updateElement('temperature', data.temperature);
            this.updateElement('feelsLike', data.feelsLike);
            this.updateElement('weatherDescription', data.description);
            this.updateElement('weatherDetails', this.getWeatherDetails(data));
            this.updateElement('lastUpdated', this.formatTime(data.timestamp));

            // Update metrics
            this.updateElement('humidity', data.humidity);
            this.updateElement('windSpeed', data.windSpeed.toFixed(1));
            this.updateElement('windDirection', this.getWindDirection(data.windDeg));
            this.updateElement('windDescription', this.getWindDescription(data.windSpeed));
            this.updateElement('pressure', data.pressure);
            this.updateElement('pressureStatus', this.getPressureStatus(data.pressure));
            this.updateElement('visibility', data.visibility);
            this.updateElement('visibilityStatus', this.getVisibilityStatus(data.visibility));
            this.updateElement('cloudiness', data.cloudiness);
            this.updateElement('uvIndex', this.getUVIndex(data));
            this.updateElement('uvStatus', this.getUVStatus(this.getUVIndex(data)));

            // Update temperature extremes
            this.updateElement('tempMax', `${data.tempMax}°C`);
            this.updateElement('tempMin', `${data.tempMin}°C`);

            // Update coordinates
            this.updateElement('coordinates', 
                `${data.latitude.toFixed(2)}°N, ${data.longitude.toFixed(2)}°E`);
            this.updateElement('timezone', this.calculateTimezone(data.sunrise, data.sunset));

            // Update progress bars
            document.getElementById('humidityFill').style.width = `${data.humidity}%`;
            document.getElementById('cloudFill').style.width = `${data.cloudiness}%`;

            // Update humidity status
            this.updateElement('humidityStatus', this.getHumidityStatus(data.humidity));

            // Update cloud status
            this.updateElement('cloudStatus', this.getCloudStatus(data.cloudiness));

            // Update weather icon
            this.updateWeatherIcon(data.icon, data.weatherMain);

        } catch (error) {
            console.error('Error displaying weather data:', error);
            throw error;
        }
    }

    updateElement(id, content) {
        const element = document.getElementById(id);
        if (element) {
            element.textContent = content;
        }
    }

    updateWeatherIcon(iconCode, weatherMain) {
        const iconMap = {
            '01d': '☀️', '01n': '🌙',
            '02d': '⛅', '02n': '☁️',
            '03d': '☁️', '03n': '☁️',
            '04d': '☁️', '04n': '☁️',
            '09d': '🌧️', '09n': '🌧️',
            '10d': '🌦️', '10n': '🌧️',
            '11d': '⛈️', '11n': '⛈️',
            '13d': '❄️', '13n': '❄️',
            '50d': '🌫️', '50n': '🌫️'
        };

        const icon = iconMap[iconCode] || this.getWeatherEmoji(weatherMain);
        document.getElementById('weatherIcon').textContent = icon;
    }

    getWeatherEmoji(weatherMain) {
        const emojiMap = {
            'Clear': '☀️',
            'Clouds': '☁️',
            'Drizzle': '🌧️',
            'Rain': '🌧️',
            'Thunderstorm': '⛈️',
            'Snow': '❄️',
            'Mist': '🌫️',
            'Smoke': '💨',
            'Haze': '🌫️',
            'Dust': '🌫️',
            'Fog': '🌫️',
            'Sand': '🌫️',
            'Ash': '🌫️',
            'Squall': '💨',
            'Tornado': '🌪️'
        };
        return emojiMap[weatherMain] || '🌤️';
    }

    // ============================================
    // HELPER FUNCTIONS - DATA ANALYSIS
    // ============================================

    getWeatherDetails(data) {
        return `Cloudy at ${data.cloudiness}%, Wind: ${this.getWindDirection(data.windDeg)}`;
    }

    getWindDirection(degrees) {
        const directions = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
                          'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
        const index = Math.round((degrees % 360) / 22.5);
        return directions[index % 16];
    }

    getWindDescription(speed) {
        if (speed < 1) return 'Calm';
        if (speed < 2) return 'Light air';
        if (speed < 4) return 'Light breeze';
        if (speed < 7) return 'Gentle breeze';
        if (speed < 11) return 'Moderate breeze';
        if (speed < 16) return 'Fresh breeze';
        if (speed < 21) return 'Strong breeze';
        if (speed < 28) return 'Near gale';
        if (speed < 33) return 'Gale';
        if (speed < 40) return 'Strong gale';
        if (speed < 47) return 'Storm';
        return 'Violent storm';
    }

    getHumidityStatus(humidity) {
        if (humidity < 30) return 'Dry';
        if (humidity < 50) return 'Moderate';
        if (humidity < 70) return 'Humid';
        return 'Very humid';
    }

    getPressureStatus(pressure) {
        if (pressure < 1000) return 'Low - Storms possible';
        if (pressure < 1013) return 'Dropping';
        if (pressure < 1025) return 'Normal';
        return 'High - Fair weather';
    }

    getVisibilityStatus(visibility) {
        if (visibility < 1) return 'Very poor';
        if (visibility < 5) return 'Poor';
        if (visibility < 10) return 'Moderate';
        return 'Excellent';
    }

    getCloudStatus(cloudiness) {
        if (cloudiness < 10) return 'Clear sky';
        if (cloudiness < 30) return 'Mostly clear';
        if (cloudiness < 70) return 'Partly cloudy';
        if (cloudiness < 90) return 'Mostly cloudy';
        return 'Overcast';
    }

    getUVIndex(data) {
        // Simplified UV index estimation based on time of day and weather
        const hour = new Date().getHours();
        const cloudAdjustment = 1 - (data.cloudiness / 100) * 0.8;
        const timeOfDayFactor = Math.sin(((hour - 6) * Math.PI) / 12);
        const baseUV = Math.max(0, timeOfDayFactor * 11);
        return Math.round(baseUV * cloudAdjustment * 10) / 10;
    }

    getUVStatus(uvIndex) {
        if (uvIndex < 3) return 'Low';
        if (uvIndex < 6) return 'Moderate';
        if (uvIndex < 8) return 'High';
        if (uvIndex < 11) return 'Very High';
        return 'Extreme';
    }

    calculateTimezone(sunrise, sunset) {
        // Simplified timezone calculation
        const now = new Date().getTime() / 1000;
        const sunPosition = (now - sunrise) / (sunset - sunrise);
        const estimatedOffset = Math.round((sunPosition - 0.5) * 24);
        return (estimatedOffset >= 0 ? '+' : '') + estimatedOffset;
    }

    formatTime(date) {
        return new Intl.DateTimeFormat('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        }).format(date);
    }

    isValidCity(city) {
        return /^[a-zA-Z\s\-']+$/.test(city) && city.length > 0;
    }

    // ============================================
    // RECENT SEARCHES
    // ============================================

    addRecentSearch(city) {
        // Remove duplicates
        this.recentSearches = this.recentSearches.filter(
            c => c.toLowerCase() !== city.toLowerCase()
        );

        // Add to beginning
        this.recentSearches.unshift(city);

        // Keep only last 5
        this.recentSearches = this.recentSearches.slice(0, 5);

        // Save to localStorage
        this.saveRecentSearches();
        this.renderRecentSearches();
    }

    saveRecentSearches() {
        try {
            localStorage.setItem('recentSearches', JSON.stringify(this.recentSearches));
        } catch (error) {
            console.error('Error saving recent searches:', error);
        }
    }

    loadRecentSearches() {
        try {
            const stored = localStorage.getItem('recentSearches');
            if (stored) {
                this.recentSearches = JSON.parse(stored);
            }
        } catch (error) {
            console.error('Error loading recent searches:', error);
            this.recentSearches = [];
        }
    }

    renderRecentSearches() {
        if (this.recentSearches.length === 0) {
            this.recentSearchesSection.style.display = 'none';
            return;
        }

        this.recentSearchesSection.style.display = 'block';
        this.recentList.innerHTML = '';

        this.recentSearches.forEach(city => {
            const btn = document.createElement('button');
            btn.className = 'recent-btn';
            btn.textContent = city;
            btn.type = 'button';
            btn.addEventListener('click', async () => {
                this.lastQuery = city;
                await this.fetchWeatherData(city);
            });
            this.recentList.appendChild(btn);
        });
    }

    // ============================================
    // UI STATE MANAGEMENT
    // ============================================

    showLoadingState() {
        this.hideAllStates();
        this.loadingState.style.display = 'flex';
    }

    showErrorState(message) {
        this.hideAllStates();
        this.errorMessage.textContent = message;
        this.errorState.style.display = 'flex';
    }

    showEmptyState() {
        this.hideAllStates();
        this.emptyState.style.display = 'flex';
    }

    hideAllStates() {
        this.weatherDisplay.style.display = 'none';
        this.emptyState.style.display = 'none';
        this.loadingState.style.display = 'none';
        this.errorState.style.display = 'none';
    }
}

// ============================================
// INITIALIZE APP
// ============================================

document.addEventListener('DOMContentLoaded', () => {
    new WeatherDashboard();
});

// ============================================
// DEMO MODE - SIMULATED API RESPONSE
// ============================================

// Override fetch to use mock data for demo
const originalFetch = window.fetch;
window.fetch = async function(url, options) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800));

    // Mock weather data
    const mockData = {
        'london': {
            name: 'London',
            sys: { country: 'GB', sunrise: 1622473201, sunset: 1622532601 },
            coord: { lat: 51.51, lon: -0.13 },
            main: {
                temp: 18,
                feels_like: 17,
                temp_min: 15,
                temp_max: 20,
                pressure: 1013,
                humidity: 72
            },
            wind: { speed: 3.5, deg: 230 },
            clouds: { all: 45 },
            visibility: 10000,
            weather: [{ main: 'Clouds', description: 'partly cloudy', icon: '02d' }]
        },
        'paris': {
            name: 'Paris',
            sys: { country: 'FR', sunrise: 1622470601, sunset: 1622535001 },
            coord: { lat: 48.86, lon: 2.35 },
            main: {
                temp: 20,
                feels_like: 19,
                temp_min: 17,
                temp_max: 23,
                pressure: 1015,
                humidity: 65
            },
            wind: { speed: 2.8, deg: 280 },
            clouds: { all: 30 },
            visibility: 10000,
            weather: [{ main: 'Clear', description: 'clear sky', icon: '01d' }]
        },
        'tokyo': {
            name: 'Tokyo',
            sys: { country: 'JP', sunrise: 1622408401, sunset: 1622461801 },
            coord: { lat: 35.68, lon: 139.69 },
            main: {
                temp: 26,
                feels_like: 25,
                temp_min: 23,
                temp_max: 28,
                pressure: 1010,
                humidity: 80
            },
            wind: { speed: 4.2, deg: 120 },
            clouds: { all: 60 },
            visibility: 8000,
            weather: [{ main: 'Clouds', description: 'overcast clouds', icon: '04d' }]
        }
    };

    const urlObj = new URL(url);
    const city = urlObj.searchParams.get('q')?.toLowerCase();

    if (city && mockData[city]) {
        return new Response(JSON.stringify(mockData[city]), {
            status: 200,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    if (city) {
        return new Response(JSON.stringify({ cod: '404', message: 'city not found' }), {
            status: 404,
            headers: { 'Content-Type': 'application/json' }
        });
    }

    // Fallback for other requests
    return originalFetch(url, options);
};

console.log('Demo mode activated. Try searching for: London, Paris, or Tokyo');
