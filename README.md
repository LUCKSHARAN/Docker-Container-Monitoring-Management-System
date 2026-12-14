Docker Container Monitoring & Management System
A web-based dashboard for creating, managing and monitoring Docker containers through a unified interface. Built with Python, Flask and the Docker SDK, the system simplifies container administration and provides real-time resource visualization without requiring users to execute Docker commands for routine operations.
Features
- Container management: Create, start, stop, restart, pause, resume and remove containers.
- Smart container creation: Image-specific configuration, categorized image selection, recommended ports and startup commands, and optional advanced settings.
- Image support: Common operating system, web server, database, programming language and utility images, as well as local and custom images.
- Performance monitoring: CPU utilization, memory utilization, memory consumption, network throughput, disk activity and process count.
- Live logs: Retrieve application output with timestamps, automatic refresh, search and download.
- Activity history: Record management operations in a local SQLite database.
- Responsive dashboard: Full-width interface with a vibrant gradient header and visual status summaries.

Technology Stack
Component	Technology
Frontend	HTML, CSS, JavaScript
Backend	Python, Flask
Container integration	Docker Engine, Docker SDK for Python
Data visualization	JavaScript Canvas
Activity storage	SQLite
Communication	HTTP and JSON APIs


The browser sends management and monitoring requests to Flask. The backend communicates with Docker Engine to perform operations and retrieve container statistics and logs. The frontend periodically refreshes the dashboard, while SQLite stores management activity.
Prerequisites
- Python 3.10 or later
- Docker Desktop or Docker Engine configured for Linux containers
- pip package manager
- A modern web browser
- Internet connectivity when downloading images or dependencies
Installation and Usage
1. Download or clone this repository using the repository's Code menu.
2. Open a terminal in the project directory.
3. Start Docker Desktop or Docker Engine and verify that it is running:
   docker info
4. Install the Python dependencies:
   pip install -r requirements.txt
5. Start the application:
   python app.py
6. Open the application address displayed by Flask in a web browser.


Project Structure
docker_monitor_v3/
├── app.py                 # Flask backend and Docker integration
├── requirements.txt       # Python dependencies
├── templates/
│   └── index.html         # Dashboard template
├── static/
│   ├── app.js             # Dashboard logic and visualization
│   └── style.css          # Interface styling
├── .gitignore             # Version control exclusions
└── README.md              # Project documentation
The activity database is generated during application use and should not be committed to version control.


Container Creation Workflow
1. Enter a unique container name.
2. Select an image category and Docker image.
3. Complete any image-specific fields, such as database credentials.
4. Review the recommended port mapping if external access is needed.
5. Optionally configure CPU, memory, startup commands and environment variables under Advanced Settings.
6. Create the container and verify its running status.
7. Select the container to view performance metrics and logs.


Example Image Configurations
Image	Typical configuration
Ubuntu / Alpine	Automatic foreground process for monitoring
Nginx / Apache	Default web server startup command; optional port mapping
MySQL / MariaDB	Required database initialization credentials
PostgreSQL	Required database initialization password
Redis	Default service startup command
Custom images	Configuration depends on the image documentation


Performance Metrics
Metric	Description
CPU utilization	Processing resources consumed by the container
Memory utilization	Percentage of the reported memory limit in use
Memory consumption	Memory usage measured in MiB
Network activity	Incoming and outgoing data transfer rates
Disk activity	Block device read and write rates
Process count	Number of reported container tasks (PIDs)
Uptime	Time elapsed since the container started


Metrics are retrieved from Docker Engine. Idle containers may show minimal activity. Network and disk transfer rates require successive samples, and metric availability depends on the Docker environment.
Logging
The dashboard distinguishes between application logs generated through container standard output and standard error, and management activity recorded by the portal. Containers that do not produce output may have empty application logs.
Testing and Demonstration
- Create an Nginx container using its default startup command.
- Access the web server using its configured published port and verify the welcome page.
- Generate HTTP requests and observe network activity and access logs.
- Select the running container and observe resource graphs.
- Start, stop or restart a test container and inspect its activity history.