FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*
RUN pip install --no-cache-dir --only-binary=:all: blinkpy==0.26.0 "PyJWT[crypto]==2.15.1"
WORKDIR /app
RUN mkdir /data && chown 1000:1000 /data
COPY server.py ai.py blink_cameras.py sonos.py household_calendar.py lights.py climate.py ./
COPY public public
USER 1000:1000
EXPOSE 8787 8788
CMD ["python", "-Bu", "server.py"]
