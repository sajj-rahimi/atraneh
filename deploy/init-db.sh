#!/bin/sh
set -eu
psql -v ON_ERROR_STOP=1 --username postgres --dbname postgres <<'SQL'
\getenv password DB_PASSWORD
CREATE ROLE atraneh LOGIN PASSWORD :'password';
CREATE DATABASE atraneh OWNER atraneh;
SQL
