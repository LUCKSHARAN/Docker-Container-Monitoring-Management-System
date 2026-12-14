# Docker Container Monitoring & Management System

## Overview

A web-based dashboard for creating, managing and monitoring Docker containers. The system integrates Flask with Docker Engine to simplify container administration, visualize resource utilization and retrieve application logs through a centralized interface.

## Key Features

- Create, start, stop, restart, pause, resume and remove containers.
- Smart image-specific configuration with optional advanced settings.
- Real-time CPU, memory, network, disk and process monitoring.
- Container logs and management activity history.
- Responsive dashboard with automatic data refresh.
- Support for common operating system, web server, database and custom images.

## Technology Stack

| Component | Technology |
|---|---|
| Frontend | HTML, CSS, JavaScript |
| Backend | Python, Flask |
| Container management | Docker Engine, Docker SDK |
| Activity storage | SQLite |

## System Architecture

The web dashboard communicates with the Flask backend through HTTP and JSON APIs. Flask uses the Docker SDK to manage containers and retrieve performance statistics and logs. SQLite stores management activity records.

## Installation and Usage

**Prerequisites:** Python, pip and a running Docker Engine or Docker Desktop installation.

1. Clone or download this repository and open the project directory.
2. Install the dependencies:

   ```bash
   pip install -r requirements.txt
   ```

3. Start the application:

   ```bash
   python app.py
   ```

4. Open the application address displayed in the terminal.
5. Select a Docker image, enter the required configuration and create a container.
6. Use the dashboard to manage containers, monitor performance and view logs.

## Project Structure

```text
├── app.py
├── requirements.txt
├── README.md
├── .gitignore
├── static/
│   ├── app.js
│   └── style.css
└── templates/
    └── index.html
```

## Security and Future Enhancements

The application is intended for trusted development and educational environments. Public deployment requires authentication, access restrictions and secure communication.

Future enhancements include resource alerts, historical performance analytics, multi-host management and cloud deployment.
