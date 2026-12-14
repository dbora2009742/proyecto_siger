--
-- PostgreSQL database dump
--
CREATE EXTENSION IF NOT EXISTS postgis;

\restrict twJgadAxUqlg558zOYhTF7etjV7yQqtgcWPTv7W1wwMrP0SDWIIpq7lHiW0SACf

-- Dumped from database version 18.7 (1a43115)
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: accion_auditoria; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.accion_auditoria AS ENUM (
    'CREACION',
    'EDICION',
    'CAMBIO_ROL',
    'BAJA',
    'ACTIVACION',
    'LOGIN',
    'LOGOUT'
);


--
-- Name: categoria_recurso; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.categoria_recurso AS ENUM (
    'SEGREGACION',
    'COMPOSTAJE',
    'RECICLAJE',
    'OTRO'
);


--
-- Name: dictamen_fiscalizacion; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.dictamen_fiscalizacion AS ENUM (
    'PENDIENTE',
    'APROBADO',
    'OBSERVADO',
    'CONFORME',
    'CON_DESVIOS'
);


--
-- Name: estado_fisico_tacho; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_fisico_tacho AS ENUM (
    'BUENO',
    'DETERIORADO',
    'DAÑADO',
    'QUEMADO',
    'ROBADO'
);


--
-- Name: estado_incidencia; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_incidencia AS ENUM (
    'ABIERTA',
    'EN_ATENCION',
    'RESUELTA',
    'CERRADA'
);


--
-- Name: estado_operativo_tacho; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_operativo_tacho AS ENUM (
    'OPERATIVO',
    'FUERA_DE_SERVICIO',
    'EN_MANTENIMIENTO'
);


--
-- Name: estado_pesaje; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_pesaje AS ENUM (
    'REGISTRADO',
    'ANULADO'
);


--
-- Name: estado_servicio; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_servicio AS ENUM (
    'PROGRAMADO',
    'EN_CURSO',
    'FINALIZADO',
    'CANCELADO',
    'NO_EJECUTADO'
);


--
-- Name: estado_subzona; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_subzona AS ENUM (
    'ACTIVA',
    'INACTIVA'
);


--
-- Name: estado_vehiculo; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.estado_vehiculo AS ENUM (
    'DISPONIBLE',
    'EN_SERVICIO',
    'EN_MANTENIMIENTO',
    'BAJA'
);


--
-- Name: rol_usuario; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rol_usuario AS ENUM (
    'ADMIN_FISCALIZADOR',
    'RESPONSABLE_RUTA',
    'OPERADOR_BALANZA'
);


--
-- Name: rubrica_limpieza; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.rubrica_limpieza AS ENUM (
    'COMPLETA',
    'PARCIAL',
    'INCOMPLETA'
);


--
-- Name: tipo_incidencia; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_incidencia AS ENUM (
    'FALLA_MECANICA',
    'VIA_BLOQUEADA',
    'TACHO_DAÑADO',
    'ACCIDENTE',
    'OTRO'
);


--
-- Name: tipo_personal; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_personal AS ENUM (
    'CONDUCTOR',
    'RECOLECTOR'
);


--
-- Name: tipo_tacho; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.tipo_tacho AS ENUM (
    'ORGANICO',
    'INORGANICO',
    'RECICLABLE',
    'PELIGROSO',
    'GENERAL'
);


--
-- Name: turno_servicio; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.turno_servicio AS ENUM (
    'MAÑANA',
    'TARDE',
    'NOCHE'
);


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: asistencia_tacho; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.asistencia_tacho (
    id_asistencia integer NOT NULL,
    id_servicio integer NOT NULL,
    id_subzona integer NOT NULL,
    id_tacho integer NOT NULL,
    vaciado boolean DEFAULT true NOT NULL,
    estado_fisico public.estado_fisico_tacho DEFAULT 'BUENO'::public.estado_fisico_tacho NOT NULL,
    motivo text,
    registrado_por integer NOT NULL,
    registrado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT asistencia_robado_no_vaciado CHECK (((estado_fisico <> 'ROBADO'::public.estado_fisico_tacho) OR (vaciado = false)))
);


--
-- Name: asistencia_tacho_id_asistencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.asistencia_tacho_id_asistencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: asistencia_tacho_id_asistencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.asistencia_tacho_id_asistencia_seq OWNED BY public.asistencia_tacho.id_asistencia;


--
-- Name: auditoria_usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.auditoria_usuario (
    id_auditoria bigint NOT NULL,
    id_actor integer NOT NULL,
    id_afectado integer,
    accion public.accion_auditoria NOT NULL,
    detalle_json jsonb,
    ip_origen character varying(45),
    fecha_hora timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: auditoria_usuario_id_auditoria_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.auditoria_usuario_id_auditoria_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: auditoria_usuario_id_auditoria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.auditoria_usuario_id_auditoria_seq OWNED BY public.auditoria_usuario.id_auditoria;


--
-- Name: cierre_subzona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.cierre_subzona (
    id_cierre integer NOT NULL,
    id_servicio integer NOT NULL,
    id_subzona integer NOT NULL,
    validado_por integer,
    rubrica_limpieza public.rubrica_limpieza,
    puntaje_operario integer,
    dictamen_fiscalizacion public.dictamen_fiscalizacion DEFAULT 'PENDIENTE'::public.dictamen_fiscalizacion NOT NULL,
    observacion_fiscalizacion text,
    foto_evidencia_url text,
    fecha_hora timestamp with time zone DEFAULT now() NOT NULL,
    estado character varying(10) DEFAULT 'CERRADA'::character varying NOT NULL,
    motivo_omision text,
    observacion text,
    cerrado_por integer,
    CONSTRAINT cierre_subzona_estado_check CHECK (((estado)::text = ANY ((ARRAY['CERRADA'::character varying, 'OMITIDA'::character varying])::text[]))),
    CONSTRAINT cierre_subzona_omitida_motivo_check CHECK ((((estado)::text <> 'OMITIDA'::text) OR (length(TRIM(BOTH FROM COALESCE(motivo_omision, ''::text))) >= 5))),
    CONSTRAINT cierre_subzona_puntaje_operario_check CHECK (((puntaje_operario >= 0) AND (puntaje_operario <= 100)))
);


--
-- Name: cierre_subzona_id_cierre_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.cierre_subzona_id_cierre_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: cierre_subzona_id_cierre_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.cierre_subzona_id_cierre_seq OWNED BY public.cierre_subzona.id_cierre;


--
-- Name: equipo_recolector; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipo_recolector (
    id_equipo integer NOT NULL,
    id_personal integer NOT NULL
);


--
-- Name: equipo_trabajo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.equipo_trabajo (
    id_equipo integer NOT NULL,
    id_vehiculo integer NOT NULL,
    id_responsable integer NOT NULL,
    nombre character varying(100) NOT NULL,
    integrantes_detalle jsonb DEFAULT '[]'::jsonb NOT NULL,
    activo boolean DEFAULT true NOT NULL,
    id_conductor integer
);


--
-- Name: equipo_trabajo_id_equipo_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.equipo_trabajo_id_equipo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: equipo_trabajo_id_equipo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.equipo_trabajo_id_equipo_seq OWNED BY public.equipo_trabajo.id_equipo;


--
-- Name: historial_telemetria; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.historial_telemetria (
    id_telemetria bigint NOT NULL,
    id_servicio integer NOT NULL,
    posicion_punto public.geometry(Point,4326) NOT NULL,
    velocidad_kmh numeric(5,2),
    fecha_hora timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT historial_telemetria_velocidad_kmh_check CHECK ((velocidad_kmh >= (0)::numeric))
);


--
-- Name: historial_telemetria_id_telemetria_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.historial_telemetria_id_telemetria_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: historial_telemetria_id_telemetria_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.historial_telemetria_id_telemetria_seq OWNED BY public.historial_telemetria.id_telemetria;


--
-- Name: incidencia_operativa; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.incidencia_operativa (
    id_incidencia integer NOT NULL,
    id_servicio integer NOT NULL,
    reportado_por integer NOT NULL,
    atendido_por integer,
    tipo_incidencia public.tipo_incidencia NOT NULL,
    descripcion text NOT NULL,
    foto_evidencia_url text,
    ubicacion_punto public.geometry(Point,4326),
    estado_incidencia public.estado_incidencia DEFAULT 'ABIERTA'::public.estado_incidencia NOT NULL,
    accion_tomada text,
    reportado_en timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: incidencia_operativa_id_incidencia_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.incidencia_operativa_id_incidencia_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: incidencia_operativa_id_incidencia_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.incidencia_operativa_id_incidencia_seq OWNED BY public.incidencia_operativa.id_incidencia;


--
-- Name: personal_operativo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.personal_operativo (
    id_personal integer NOT NULL,
    dni character varying(8) NOT NULL,
    nombres_apellidos character varying(150) NOT NULL,
    tipo public.tipo_personal NOT NULL,
    telefono character varying(15),
    activo boolean DEFAULT true NOT NULL,
    CONSTRAINT personal_operativo_dni_check CHECK (((dni)::text ~ '^[0-9]{8}$'::text))
);


--
-- Name: personal_operativo_id_personal_seq; Type: SEQUENCE; Schema: public; Owner: -
--

ALTER TABLE public.personal_operativo ALTER COLUMN id_personal ADD GENERATED ALWAYS AS IDENTITY (
    SEQUENCE NAME public.personal_operativo_id_personal_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1
);


--
-- Name: recurso_educativo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recurso_educativo (
    id_recurso integer NOT NULL,
    creado_por integer NOT NULL,
    titulo character varying(200) NOT NULL,
    descripcion text,
    categoria public.categoria_recurso NOT NULL,
    material_url text NOT NULL,
    imagen_portada_url text,
    publicado boolean DEFAULT false NOT NULL,
    visualizaciones integer DEFAULT 0 NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT recurso_educativo_visualizaciones_check CHECK ((visualizaciones >= 0))
);


--
-- Name: recurso_educativo_id_recurso_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.recurso_educativo_id_recurso_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: recurso_educativo_id_recurso_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.recurso_educativo_id_recurso_seq OWNED BY public.recurso_educativo.id_recurso;


--
-- Name: registro_pesaje; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.registro_pesaje (
    id_pesaje integer NOT NULL,
    id_servicio integer NOT NULL,
    registrado_por integer NOT NULL,
    nro_ticket character varying(30) NOT NULL,
    peso_bruto_kg integer NOT NULL,
    tara_kg integer NOT NULL,
    peso_neto_kg integer GENERATED ALWAYS AS ((peso_bruto_kg - tara_kg)) STORED,
    es_contingencia boolean DEFAULT false NOT NULL,
    motivo_contingencia text,
    porcentaje_llenado numeric(5,2),
    volumen_estimado_m3 numeric(8,3),
    estado public.estado_pesaje DEFAULT 'REGISTRADO'::public.estado_pesaje NOT NULL,
    motivo_anulacion text,
    anulado_por integer,
    anulado_en timestamp with time zone,
    fecha_hora timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT anulacion_coherente CHECK ((((estado = 'ANULADO'::public.estado_pesaje) AND (anulado_por IS NOT NULL) AND (motivo_anulacion IS NOT NULL)) OR (estado = 'REGISTRADO'::public.estado_pesaje))),
    CONSTRAINT registro_pesaje_peso_bruto_kg_check CHECK ((peso_bruto_kg > 0)),
    CONSTRAINT registro_pesaje_porcentaje_llenado_check CHECK (((porcentaje_llenado >= (0)::numeric) AND (porcentaje_llenado <= (100)::numeric))),
    CONSTRAINT registro_pesaje_tara_kg_check CHECK ((tara_kg > 0)),
    CONSTRAINT registro_pesaje_volumen_estimado_m3_check CHECK ((volumen_estimado_m3 >= (0)::numeric))
);


--
-- Name: registro_pesaje_id_pesaje_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.registro_pesaje_id_pesaje_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: registro_pesaje_id_pesaje_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.registro_pesaje_id_pesaje_seq OWNED BY public.registro_pesaje.id_pesaje;


--
-- Name: ruta_programada; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ruta_programada (
    id_ruta integer NOT NULL,
    id_equipo integer NOT NULL,
    creado_por integer NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(100) NOT NULL,
    turno public.turno_servicio NOT NULL,
    dias_semana character varying(30) NOT NULL,
    activa boolean DEFAULT true NOT NULL,
    fecha_inicio date DEFAULT CURRENT_DATE NOT NULL,
    fecha_fin date,
    CONSTRAINT chk_ruta_dias_formato CHECK (((dias_semana)::text ~ '^(LUN|MAR|MIE|JUE|VIE|SAB|DOM)(,(LUN|MAR|MIE|JUE|VIE|SAB|DOM))*$'::text)),
    CONSTRAINT chk_ruta_vigencia CHECK (((fecha_fin IS NULL) OR (fecha_fin >= fecha_inicio)))
);


--
-- Name: ruta_programada_id_ruta_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ruta_programada_id_ruta_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ruta_programada_id_ruta_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ruta_programada_id_ruta_seq OWNED BY public.ruta_programada.id_ruta;


--
-- Name: ruta_subzona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ruta_subzona (
    id_ruta_subzona integer NOT NULL,
    id_ruta integer NOT NULL,
    id_subzona integer NOT NULL,
    orden_secuencia integer NOT NULL,
    CONSTRAINT ruta_subzona_orden_secuencia_check CHECK ((orden_secuencia > 0))
);


--
-- Name: ruta_subzona_id_ruta_subzona_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.ruta_subzona_id_ruta_subzona_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: ruta_subzona_id_ruta_subzona_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.ruta_subzona_id_ruta_subzona_seq OWNED BY public.ruta_subzona.id_ruta_subzona;


--
-- Name: servicio_diario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.servicio_diario (
    id_servicio integer NOT NULL,
    id_ruta integer NOT NULL,
    id_equipo integer NOT NULL,
    id_vehiculo integer NOT NULL,
    id_responsable integer NOT NULL,
    fecha date NOT NULL,
    estado_servicio public.estado_servicio DEFAULT 'PROGRAMADO'::public.estado_servicio NOT NULL,
    km_inicial integer,
    km_final integer,
    galones_combustible numeric(6,2),
    hora_inicio timestamp with time zone,
    hora_fin timestamp with time zone,
    ubicacion_actual public.geometry(Point,4326),
    turno public.turno_servicio NOT NULL,
    motivo_cancelacion text,
    cancelado_por integer,
    cancelado_en timestamp with time zone,
    CONSTRAINT km_fin_mayor_inicial CHECK (((km_final IS NULL) OR (km_inicial IS NULL) OR (km_final >= km_inicial))),
    CONSTRAINT servicio_cancelado_con_motivo CHECK (((estado_servicio <> 'CANCELADO'::public.estado_servicio) OR ((motivo_cancelacion IS NOT NULL) AND (length(btrim(motivo_cancelacion)) > 0)))),
    CONSTRAINT servicio_diario_galones_combustible_check CHECK ((galones_combustible >= (0)::numeric)),
    CONSTRAINT servicio_diario_km_final_check CHECK ((km_final >= 0)),
    CONSTRAINT servicio_diario_km_inicial_check CHECK ((km_inicial >= 0)),
    CONSTRAINT servicio_horas_validas CHECK (((hora_fin IS NULL) OR (hora_inicio IS NULL) OR (hora_fin >= hora_inicio)))
);


--
-- Name: servicio_diario_id_servicio_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.servicio_diario_id_servicio_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: servicio_diario_id_servicio_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.servicio_diario_id_servicio_seq OWNED BY public.servicio_diario.id_servicio;


--
-- Name: subzona; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subzona (
    id_subzona integer NOT NULL,
    id_zona_macro integer NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(100) NOT NULL,
    estado public.estado_subzona DEFAULT 'ACTIVA'::public.estado_subzona NOT NULL,
    geometria_poligono public.geometry(Polygon,4326)
);


--
-- Name: subzona_id_subzona_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.subzona_id_subzona_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: subzona_id_subzona_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.subzona_id_subzona_seq OWNED BY public.subzona.id_subzona;


--
-- Name: tacho; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.tacho (
    id_tacho integer NOT NULL,
    id_subzona integer NOT NULL,
    codigo_qr uuid DEFAULT public.uuid_generate_v4() NOT NULL,
    codigo_visible character varying(20) NOT NULL,
    tipo_tacho public.tipo_tacho NOT NULL,
    capacidad_litros integer NOT NULL,
    estado_fisico public.estado_fisico_tacho DEFAULT 'BUENO'::public.estado_fisico_tacho NOT NULL,
    estado_operativo public.estado_operativo_tacho DEFAULT 'OPERATIVO'::public.estado_operativo_tacho NOT NULL,
    ubicacion_punto public.geometry(Point,4326) NOT NULL,
    direccion_referencia character varying(200),
    ultimo_vaciado timestamp with time zone,
    activo boolean DEFAULT true NOT NULL,
    CONSTRAINT tacho_capacidad_litros_check CHECK ((capacidad_litros > 0))
);


--
-- Name: tacho_id_tacho_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.tacho_id_tacho_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: tacho_id_tacho_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.tacho_id_tacho_seq OWNED BY public.tacho.id_tacho;


--
-- Name: usuario; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.usuario (
    id_usuario integer NOT NULL,
    nombres_apellidos character varying(150) NOT NULL,
    dni character(8) NOT NULL,
    correo character varying(120) NOT NULL,
    telefono character varying(15),
    password_hash text NOT NULL,
    rol public.rol_usuario NOT NULL,
    nro_licencia character varying(20),
    activo boolean DEFAULT true NOT NULL,
    creado_en timestamp with time zone DEFAULT now() NOT NULL,
    licencia_categoria character varying(10),
    punto_asignado character varying(100),
    CONSTRAINT chk_licencia_categoria CHECK (((licencia_categoria IS NULL) OR ((licencia_categoria)::text = ANY ((ARRAY['A-IIIa'::character varying, 'A-IIIb'::character varying, 'A-IIIc'::character varying])::text[]))))
);


--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.usuario_id_usuario_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: usuario_id_usuario_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.usuario_id_usuario_seq OWNED BY public.usuario.id_usuario;


--
-- Name: valoracion_ciudadana; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.valoracion_ciudadana (
    id_valoracion integer NOT NULL,
    id_subzona integer NOT NULL,
    id_tacho integer NOT NULL,
    puntuacion integer NOT NULL,
    comentario text,
    ip_hash character varying(64),
    huella_hash character varying(64),
    fecha_hora timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT valoracion_ciudadana_puntuacion_check CHECK (((puntuacion >= 1) AND (puntuacion <= 5)))
);


--
-- Name: valoracion_ciudadana_id_valoracion_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.valoracion_ciudadana_id_valoracion_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: valoracion_ciudadana_id_valoracion_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.valoracion_ciudadana_id_valoracion_seq OWNED BY public.valoracion_ciudadana.id_valoracion;


--
-- Name: vehiculo; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.vehiculo (
    id_vehiculo integer NOT NULL,
    placa character varying(10) NOT NULL,
    codigo_interno character varying(20),
    tipo_vehiculo character varying(50) NOT NULL,
    capacidad_m3 numeric(6,2) NOT NULL,
    tara_kg integer NOT NULL,
    estado_vehiculo public.estado_vehiculo DEFAULT 'DISPONIBLE'::public.estado_vehiculo NOT NULL,
    kilometraje_actual integer DEFAULT 0 NOT NULL,
    CONSTRAINT vehiculo_capacidad_m3_check CHECK ((capacidad_m3 > (0)::numeric)),
    CONSTRAINT vehiculo_kilometraje_actual_check CHECK ((kilometraje_actual >= 0)),
    CONSTRAINT vehiculo_tara_kg_check CHECK ((tara_kg > 0))
);


--
-- Name: vehiculo_id_vehiculo_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.vehiculo_id_vehiculo_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: vehiculo_id_vehiculo_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.vehiculo_id_vehiculo_seq OWNED BY public.vehiculo.id_vehiculo;


--
-- Name: zona_macro; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.zona_macro (
    id_zona_macro integer NOT NULL,
    codigo character varying(20) NOT NULL,
    nombre character varying(100) NOT NULL,
    descripcion text,
    geometria_poligono public.geometry(Polygon,4326),
    activo boolean DEFAULT true NOT NULL
);


--
-- Name: zona_macro_id_zona_macro_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.zona_macro_id_zona_macro_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: zona_macro_id_zona_macro_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.zona_macro_id_zona_macro_seq OWNED BY public.zona_macro.id_zona_macro;


--
-- Name: asistencia_tacho id_asistencia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho ALTER COLUMN id_asistencia SET DEFAULT nextval('public.asistencia_tacho_id_asistencia_seq'::regclass);


--
-- Name: auditoria_usuario id_auditoria; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria_usuario ALTER COLUMN id_auditoria SET DEFAULT nextval('public.auditoria_usuario_id_auditoria_seq'::regclass);


--
-- Name: cierre_subzona id_cierre; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona ALTER COLUMN id_cierre SET DEFAULT nextval('public.cierre_subzona_id_cierre_seq'::regclass);


--
-- Name: equipo_trabajo id_equipo; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_trabajo ALTER COLUMN id_equipo SET DEFAULT nextval('public.equipo_trabajo_id_equipo_seq'::regclass);


--
-- Name: historial_telemetria id_telemetria; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_telemetria ALTER COLUMN id_telemetria SET DEFAULT nextval('public.historial_telemetria_id_telemetria_seq'::regclass);


--
-- Name: incidencia_operativa id_incidencia; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencia_operativa ALTER COLUMN id_incidencia SET DEFAULT nextval('public.incidencia_operativa_id_incidencia_seq'::regclass);


--
-- Name: recurso_educativo id_recurso; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurso_educativo ALTER COLUMN id_recurso SET DEFAULT nextval('public.recurso_educativo_id_recurso_seq'::regclass);


--
-- Name: registro_pesaje id_pesaje; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registro_pesaje ALTER COLUMN id_pesaje SET DEFAULT nextval('public.registro_pesaje_id_pesaje_seq'::regclass);


--
-- Name: ruta_programada id_ruta; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_programada ALTER COLUMN id_ruta SET DEFAULT nextval('public.ruta_programada_id_ruta_seq'::regclass);


--
-- Name: ruta_subzona id_ruta_subzona; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona ALTER COLUMN id_ruta_subzona SET DEFAULT nextval('public.ruta_subzona_id_ruta_subzona_seq'::regclass);


--
-- Name: servicio_diario id_servicio; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario ALTER COLUMN id_servicio SET DEFAULT nextval('public.servicio_diario_id_servicio_seq'::regclass);


--
-- Name: subzona id_subzona; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subzona ALTER COLUMN id_subzona SET DEFAULT nextval('public.subzona_id_subzona_seq'::regclass);


--
-- Name: tacho id_tacho; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tacho ALTER COLUMN id_tacho SET DEFAULT nextval('public.tacho_id_tacho_seq'::regclass);


--
-- Name: usuario id_usuario; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario ALTER COLUMN id_usuario SET DEFAULT nextval('public.usuario_id_usuario_seq'::regclass);


--
-- Name: valoracion_ciudadana id_valoracion; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.valoracion_ciudadana ALTER COLUMN id_valoracion SET DEFAULT nextval('public.valoracion_ciudadana_id_valoracion_seq'::regclass);


--
-- Name: vehiculo id_vehiculo; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vehiculo ALTER COLUMN id_vehiculo SET DEFAULT nextval('public.vehiculo_id_vehiculo_seq'::regclass);


--
-- Name: zona_macro id_zona_macro; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zona_macro ALTER COLUMN id_zona_macro SET DEFAULT nextval('public.zona_macro_id_zona_macro_seq'::regclass);


--
-- Name: asistencia_tacho asistencia_tacho_id_servicio_id_tacho_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_id_servicio_id_tacho_key UNIQUE (id_servicio, id_tacho);


--
-- Name: asistencia_tacho asistencia_tacho_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_pkey PRIMARY KEY (id_asistencia);


--
-- Name: auditoria_usuario auditoria_usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria_usuario
    ADD CONSTRAINT auditoria_usuario_pkey PRIMARY KEY (id_auditoria);


--
-- Name: cierre_subzona cierre_subzona_id_servicio_id_subzona_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_id_servicio_id_subzona_key UNIQUE (id_servicio, id_subzona);


--
-- Name: cierre_subzona cierre_subzona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_pkey PRIMARY KEY (id_cierre);


--
-- Name: equipo_recolector equipo_recolector_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_recolector
    ADD CONSTRAINT equipo_recolector_pkey PRIMARY KEY (id_equipo, id_personal);


--
-- Name: equipo_trabajo equipo_trabajo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_trabajo
    ADD CONSTRAINT equipo_trabajo_pkey PRIMARY KEY (id_equipo);


--
-- Name: historial_telemetria historial_telemetria_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_telemetria
    ADD CONSTRAINT historial_telemetria_pkey PRIMARY KEY (id_telemetria);


--
-- Name: incidencia_operativa incidencia_operativa_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencia_operativa
    ADD CONSTRAINT incidencia_operativa_pkey PRIMARY KEY (id_incidencia);


--
-- Name: personal_operativo personal_operativo_dni_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_operativo
    ADD CONSTRAINT personal_operativo_dni_key UNIQUE (dni);


--
-- Name: personal_operativo personal_operativo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.personal_operativo
    ADD CONSTRAINT personal_operativo_pkey PRIMARY KEY (id_personal);


--
-- Name: recurso_educativo recurso_educativo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurso_educativo
    ADD CONSTRAINT recurso_educativo_pkey PRIMARY KEY (id_recurso);


--
-- Name: registro_pesaje registro_pesaje_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registro_pesaje
    ADD CONSTRAINT registro_pesaje_pkey PRIMARY KEY (id_pesaje);


--
-- Name: ruta_programada ruta_programada_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_programada
    ADD CONSTRAINT ruta_programada_codigo_key UNIQUE (codigo);


--
-- Name: ruta_programada ruta_programada_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_programada
    ADD CONSTRAINT ruta_programada_pkey PRIMARY KEY (id_ruta);


--
-- Name: ruta_subzona ruta_subzona_id_ruta_id_subzona_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona
    ADD CONSTRAINT ruta_subzona_id_ruta_id_subzona_key UNIQUE (id_ruta, id_subzona);


--
-- Name: ruta_subzona ruta_subzona_id_ruta_orden_secuencia_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona
    ADD CONSTRAINT ruta_subzona_id_ruta_orden_secuencia_key UNIQUE (id_ruta, orden_secuencia);


--
-- Name: ruta_subzona ruta_subzona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona
    ADD CONSTRAINT ruta_subzona_pkey PRIMARY KEY (id_ruta_subzona);


--
-- Name: servicio_diario servicio_diario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_pkey PRIMARY KEY (id_servicio);


--
-- Name: subzona subzona_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subzona
    ADD CONSTRAINT subzona_codigo_key UNIQUE (codigo);


--
-- Name: subzona subzona_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subzona
    ADD CONSTRAINT subzona_pkey PRIMARY KEY (id_subzona);


--
-- Name: tacho tacho_codigo_qr_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tacho
    ADD CONSTRAINT tacho_codigo_qr_key UNIQUE (codigo_qr);


--
-- Name: tacho tacho_codigo_visible_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tacho
    ADD CONSTRAINT tacho_codigo_visible_key UNIQUE (codigo_visible);


--
-- Name: tacho tacho_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tacho
    ADD CONSTRAINT tacho_pkey PRIMARY KEY (id_tacho);


--
-- Name: usuario usuario_correo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_correo_key UNIQUE (correo);


--
-- Name: usuario usuario_dni_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_dni_key UNIQUE (dni);


--
-- Name: usuario usuario_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.usuario
    ADD CONSTRAINT usuario_pkey PRIMARY KEY (id_usuario);


--
-- Name: valoracion_ciudadana valoracion_ciudadana_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.valoracion_ciudadana
    ADD CONSTRAINT valoracion_ciudadana_pkey PRIMARY KEY (id_valoracion);


--
-- Name: vehiculo vehiculo_codigo_interno_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_codigo_interno_key UNIQUE (codigo_interno);


--
-- Name: vehiculo vehiculo_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_pkey PRIMARY KEY (id_vehiculo);


--
-- Name: vehiculo vehiculo_placa_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.vehiculo
    ADD CONSTRAINT vehiculo_placa_key UNIQUE (placa);


--
-- Name: zona_macro zona_macro_codigo_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zona_macro
    ADD CONSTRAINT zona_macro_codigo_key UNIQUE (codigo);


--
-- Name: zona_macro zona_macro_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.zona_macro
    ADD CONSTRAINT zona_macro_pkey PRIMARY KEY (id_zona_macro);


--
-- Name: idx_asistencia_servicio_subzona; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asistencia_servicio_subzona ON public.asistencia_tacho USING btree (id_servicio, id_subzona);


--
-- Name: idx_asistencia_tacho; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_asistencia_tacho ON public.asistencia_tacho USING btree (id_tacho);


--
-- Name: idx_auditoria_actor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_auditoria_actor ON public.auditoria_usuario USING btree (id_actor, fecha_hora);


--
-- Name: idx_cierre_servicio; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cierre_servicio ON public.cierre_subzona USING btree (id_servicio);


--
-- Name: idx_equipo_conductor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_equipo_conductor ON public.equipo_trabajo USING btree (id_conductor);


--
-- Name: idx_equipo_recolector_personal; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_equipo_recolector_personal ON public.equipo_recolector USING btree (id_personal);


--
-- Name: idx_incidencia_ubic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_incidencia_ubic ON public.incidencia_operativa USING gist (ubicacion_punto);


--
-- Name: idx_pesaje_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pesaje_estado ON public.registro_pesaje USING btree (estado);


--
-- Name: idx_pesaje_servicio; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pesaje_servicio ON public.registro_pesaje USING btree (id_servicio);


--
-- Name: idx_ruta_equipo_turno_activa; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ruta_equipo_turno_activa ON public.ruta_programada USING btree (id_equipo, turno) WHERE activa;


--
-- Name: idx_servicio_equipo_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_servicio_equipo_fecha ON public.servicio_diario USING btree (id_equipo, fecha);


--
-- Name: idx_servicio_estado; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_servicio_estado ON public.servicio_diario USING btree (estado_servicio);


--
-- Name: idx_servicio_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_servicio_fecha ON public.servicio_diario USING btree (fecha);


--
-- Name: idx_servicio_responsable_fecha_turno; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_servicio_responsable_fecha_turno ON public.servicio_diario USING btree (id_responsable, fecha, turno) WHERE (estado_servicio <> 'CANCELADO'::public.estado_servicio);


--
-- Name: idx_servicio_ruta_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_servicio_ruta_fecha ON public.servicio_diario USING btree (id_ruta, fecha) WHERE (estado_servicio <> 'CANCELADO'::public.estado_servicio);


--
-- Name: idx_servicio_ubic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_servicio_ubic ON public.servicio_diario USING gist (ubicacion_actual);


--
-- Name: idx_servicio_vehiculo_fecha_turno; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX idx_servicio_vehiculo_fecha_turno ON public.servicio_diario USING btree (id_vehiculo, fecha, turno) WHERE (estado_servicio <> 'CANCELADO'::public.estado_servicio);


--
-- Name: idx_subzona_geom; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_subzona_geom ON public.subzona USING gist (geometria_poligono);


--
-- Name: idx_tacho_activo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tacho_activo ON public.tacho USING btree (activo);


--
-- Name: idx_tacho_subzona; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tacho_subzona ON public.tacho USING btree (id_subzona);


--
-- Name: idx_tacho_ubicacion; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_tacho_ubicacion ON public.tacho USING gist (ubicacion_punto);


--
-- Name: idx_telemetria_pos; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_telemetria_pos ON public.historial_telemetria USING gist (posicion_punto);


--
-- Name: idx_telemetria_servicio_fecha; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_telemetria_servicio_fecha ON public.historial_telemetria USING btree (id_servicio, fecha_hora);


--
-- Name: idx_usuario_activo; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuario_activo ON public.usuario USING btree (activo);


--
-- Name: idx_usuario_rol; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_usuario_rol ON public.usuario USING btree (rol);


--
-- Name: idx_zona_macro_geom; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_zona_macro_geom ON public.zona_macro USING gist (geometria_poligono);


--
-- Name: ux_equipo_activo_conductor; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_equipo_activo_conductor ON public.equipo_trabajo USING btree (id_conductor) WHERE (activo AND (id_conductor IS NOT NULL));


--
-- Name: ux_equipo_activo_responsable; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_equipo_activo_responsable ON public.equipo_trabajo USING btree (id_responsable) WHERE activo;


--
-- Name: ux_equipo_activo_vehiculo; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX ux_equipo_activo_vehiculo ON public.equipo_trabajo USING btree (id_vehiculo) WHERE activo;


--
-- Name: asistencia_tacho asistencia_tacho_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicio_diario(id_servicio);


--
-- Name: asistencia_tacho asistencia_tacho_id_subzona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_id_subzona_fkey FOREIGN KEY (id_subzona) REFERENCES public.subzona(id_subzona);


--
-- Name: asistencia_tacho asistencia_tacho_id_tacho_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_id_tacho_fkey FOREIGN KEY (id_tacho) REFERENCES public.tacho(id_tacho);


--
-- Name: asistencia_tacho asistencia_tacho_registrado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.asistencia_tacho
    ADD CONSTRAINT asistencia_tacho_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: auditoria_usuario auditoria_usuario_id_actor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria_usuario
    ADD CONSTRAINT auditoria_usuario_id_actor_fkey FOREIGN KEY (id_actor) REFERENCES public.usuario(id_usuario);


--
-- Name: auditoria_usuario auditoria_usuario_id_afectado_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.auditoria_usuario
    ADD CONSTRAINT auditoria_usuario_id_afectado_fkey FOREIGN KEY (id_afectado) REFERENCES public.usuario(id_usuario);


--
-- Name: cierre_subzona cierre_subzona_cerrado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_cerrado_por_fkey FOREIGN KEY (cerrado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: cierre_subzona cierre_subzona_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicio_diario(id_servicio);


--
-- Name: cierre_subzona cierre_subzona_id_subzona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_id_subzona_fkey FOREIGN KEY (id_subzona) REFERENCES public.subzona(id_subzona);


--
-- Name: cierre_subzona cierre_subzona_validado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.cierre_subzona
    ADD CONSTRAINT cierre_subzona_validado_por_fkey FOREIGN KEY (validado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: equipo_recolector equipo_recolector_id_equipo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_recolector
    ADD CONSTRAINT equipo_recolector_id_equipo_fkey FOREIGN KEY (id_equipo) REFERENCES public.equipo_trabajo(id_equipo) ON DELETE CASCADE;


--
-- Name: equipo_recolector equipo_recolector_id_personal_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_recolector
    ADD CONSTRAINT equipo_recolector_id_personal_fkey FOREIGN KEY (id_personal) REFERENCES public.personal_operativo(id_personal);


--
-- Name: equipo_trabajo equipo_trabajo_id_conductor_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_trabajo
    ADD CONSTRAINT equipo_trabajo_id_conductor_fkey FOREIGN KEY (id_conductor) REFERENCES public.personal_operativo(id_personal);


--
-- Name: equipo_trabajo equipo_trabajo_id_responsable_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_trabajo
    ADD CONSTRAINT equipo_trabajo_id_responsable_fkey FOREIGN KEY (id_responsable) REFERENCES public.usuario(id_usuario);


--
-- Name: equipo_trabajo equipo_trabajo_id_vehiculo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.equipo_trabajo
    ADD CONSTRAINT equipo_trabajo_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES public.vehiculo(id_vehiculo);


--
-- Name: historial_telemetria historial_telemetria_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.historial_telemetria
    ADD CONSTRAINT historial_telemetria_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicio_diario(id_servicio);


--
-- Name: incidencia_operativa incidencia_operativa_atendido_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencia_operativa
    ADD CONSTRAINT incidencia_operativa_atendido_por_fkey FOREIGN KEY (atendido_por) REFERENCES public.usuario(id_usuario);


--
-- Name: incidencia_operativa incidencia_operativa_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencia_operativa
    ADD CONSTRAINT incidencia_operativa_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicio_diario(id_servicio);


--
-- Name: incidencia_operativa incidencia_operativa_reportado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.incidencia_operativa
    ADD CONSTRAINT incidencia_operativa_reportado_por_fkey FOREIGN KEY (reportado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: recurso_educativo recurso_educativo_creado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recurso_educativo
    ADD CONSTRAINT recurso_educativo_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: registro_pesaje registro_pesaje_anulado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registro_pesaje
    ADD CONSTRAINT registro_pesaje_anulado_por_fkey FOREIGN KEY (anulado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: registro_pesaje registro_pesaje_id_servicio_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registro_pesaje
    ADD CONSTRAINT registro_pesaje_id_servicio_fkey FOREIGN KEY (id_servicio) REFERENCES public.servicio_diario(id_servicio);


--
-- Name: registro_pesaje registro_pesaje_registrado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.registro_pesaje
    ADD CONSTRAINT registro_pesaje_registrado_por_fkey FOREIGN KEY (registrado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: ruta_programada ruta_programada_creado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_programada
    ADD CONSTRAINT ruta_programada_creado_por_fkey FOREIGN KEY (creado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: ruta_programada ruta_programada_id_equipo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_programada
    ADD CONSTRAINT ruta_programada_id_equipo_fkey FOREIGN KEY (id_equipo) REFERENCES public.equipo_trabajo(id_equipo);


--
-- Name: ruta_subzona ruta_subzona_id_ruta_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona
    ADD CONSTRAINT ruta_subzona_id_ruta_fkey FOREIGN KEY (id_ruta) REFERENCES public.ruta_programada(id_ruta);


--
-- Name: ruta_subzona ruta_subzona_id_subzona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ruta_subzona
    ADD CONSTRAINT ruta_subzona_id_subzona_fkey FOREIGN KEY (id_subzona) REFERENCES public.subzona(id_subzona);


--
-- Name: servicio_diario servicio_diario_cancelado_por_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_cancelado_por_fkey FOREIGN KEY (cancelado_por) REFERENCES public.usuario(id_usuario);


--
-- Name: servicio_diario servicio_diario_id_equipo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_id_equipo_fkey FOREIGN KEY (id_equipo) REFERENCES public.equipo_trabajo(id_equipo);


--
-- Name: servicio_diario servicio_diario_id_responsable_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_id_responsable_fkey FOREIGN KEY (id_responsable) REFERENCES public.usuario(id_usuario);


--
-- Name: servicio_diario servicio_diario_id_ruta_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_id_ruta_fkey FOREIGN KEY (id_ruta) REFERENCES public.ruta_programada(id_ruta);


--
-- Name: servicio_diario servicio_diario_id_vehiculo_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.servicio_diario
    ADD CONSTRAINT servicio_diario_id_vehiculo_fkey FOREIGN KEY (id_vehiculo) REFERENCES public.vehiculo(id_vehiculo);


--
-- Name: subzona subzona_id_zona_macro_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subzona
    ADD CONSTRAINT subzona_id_zona_macro_fkey FOREIGN KEY (id_zona_macro) REFERENCES public.zona_macro(id_zona_macro);


--
-- Name: tacho tacho_id_subzona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.tacho
    ADD CONSTRAINT tacho_id_subzona_fkey FOREIGN KEY (id_subzona) REFERENCES public.subzona(id_subzona);


--
-- Name: valoracion_ciudadana valoracion_ciudadana_id_subzona_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.valoracion_ciudadana
    ADD CONSTRAINT valoracion_ciudadana_id_subzona_fkey FOREIGN KEY (id_subzona) REFERENCES public.subzona(id_subzona);


--
-- Name: valoracion_ciudadana valoracion_ciudadana_id_tacho_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.valoracion_ciudadana
    ADD CONSTRAINT valoracion_ciudadana_id_tacho_fkey FOREIGN KEY (id_tacho) REFERENCES public.tacho(id_tacho);


--
-- PostgreSQL database dump complete
--

--alter table-ciudadano

ALTER TABLE public.valoracion_ciudadana
  ADD COLUMN IF NOT EXISTS id_servicio integer
      REFERENCES public.servicio_diario(id_servicio) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS ubicacion public.geometry(Point,4326),
  ADD COLUMN IF NOT EXISTS distancia_m integer,
  ADD COLUMN IF NOT EXISTS ubicacion_verificada boolean NOT NULL DEFAULT false;

ALTER TABLE public.valoracion_ciudadana
  DROP CONSTRAINT IF EXISTS valoracion_distancia_check;

ALTER TABLE public.valoracion_ciudadana
  ADD CONSTRAINT valoracion_distancia_check
  CHECK (distancia_m IS NULL OR distancia_m >= 0);

CREATE INDEX IF NOT EXISTS idx_valoracion_huella
  ON public.valoracion_ciudadana (huella_hash, id_subzona, fecha_hora DESC);

CREATE INDEX IF NOT EXISTS idx_valoracion_ip
  ON public.valoracion_ciudadana (ip_hash, fecha_hora DESC);

CREATE INDEX IF NOT EXISTS idx_valoracion_servicio
  ON public.valoracion_ciudadana (id_servicio);


