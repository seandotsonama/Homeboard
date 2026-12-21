FROM python:3.12-slim
WORKDIR /app
RUN mkdir /data && chown 1000:1000 /data
COPY server.py .
COPY public public
USER 1000:1000
EXPOSE 8787
CMD ["python", "-Bu", "server.py"]
