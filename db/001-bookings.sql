BEGIN;

CREATE TABLE IF NOT EXISTS operators (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL
);

CREATE TABLE IF NOT EXISTS technicians (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL,
  operator_id integer NOT NULL REFERENCES operators(id),
  UNIQUE (id, operator_id)
);

CREATE TABLE IF NOT EXISTS bookings (
  id integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  technician_id integer NOT NULL,
  operator_id integer NOT NULL,
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  CHECK (start_time < end_time),
  FOREIGN KEY (technician_id, operator_id) REFERENCES technicians(id, operator_id)
);

COMMIT;
