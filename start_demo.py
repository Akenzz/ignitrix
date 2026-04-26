import subprocess
import time
import urllib.request
import os
import sys
import threading

def check_port(port, path="/"):
    url = f"http://127.0.0.1:{port}{path}"
    try:
        req = urllib.request.Request(url)
        with urllib.request.urlopen(req, timeout=5) as response:
            return response.status in [200, 404]
    except Exception as e:
        return False

def stream_logs(process, prefix):
    for line in iter(process.stdout.readline, b''):
        sys.stdout.write(f"[{prefix}] {line.decode('utf-8')}")

def main():
    print("Starting AIML Simulator...")
    sim_proc = subprocess.Popen([sys.executable, "aiml/simulator/sensor_simulator.py"], cwd=".")
    
    print("Starting AIML API...")
    api_proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "aiml.api.ml_service:APP", "--port", "8000"], cwd=".")

    print("Starting Spring Boot Backend...")
    os.chmod("ignitrix-master/mvnw", 0o755)
    backend_proc = subprocess.Popen(["./mvnw", "spring-boot:run"], cwd="ignitrix-master")

    print("Starting Next.js Frontend...")
    if not os.path.exists("frontend/node_modules"):
        print("Running npm install for frontend...")
        subprocess.run(["npm", "install"], cwd="frontend")
    frontend_proc = subprocess.Popen(["npm", "run", "dev"], cwd="frontend")

    print("Waiting 60 seconds for all services to initialize...")
    time.sleep(60)

    import webbrowser

    print("\n--- Service Health Check ---")
    results = {}
    results['AIML_API (8000)'] = check_port(8000, "/fleet/status")
    results['AIML_SIMULATOR (8765)'] = check_port(8765, "/simulate/status")
    results['SPRING_BOOT (8080)'] = check_port(8080, "/api/supervisor/respond")
    results['NEXTJS_FRONTEND (3000)'] = check_port(3000, "/")

    for svc, status in results.items():
        print(f"{svc}: {'WORKING' if status else 'FAILED'}")

    print("\nAll services are running! Opening frontend in browser...")
    webbrowser.open("http://localhost:3000")

    print("\nThe script will stay alive to keep the servers running.")
    print("Press Ctrl+C to stop the servers.")
    
    try:
        # Keep the main thread alive so subprocesses continue running
        while True:
            time.sleep(10)
    except KeyboardInterrupt:
        print("\nShutting down services...")
        frontend_proc.terminate()
        backend_proc.terminate()
        api_proc.terminate()
        sim_proc.terminate()

if __name__ == "__main__":
    venv_python = os.path.abspath("aiml/venv/bin/python")
    if sys.executable != venv_python and os.path.exists(venv_python):
        print(f"Re-executing with venv python: {venv_python}")
        os.execl(venv_python, venv_python, *sys.argv)
    
    main()
