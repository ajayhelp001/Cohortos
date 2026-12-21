-- phpMyAdmin SQL Dump
-- version 5.2.1
-- https://www.phpmyadmin.net/
--
-- Host: 127.0.0.1
-- Generation Time: Dec 21, 2026 at 01:06 PM
-- Server version: 10.4.32-MariaDB
-- PHP Version: 8.2.12

SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";
START TRANSACTION;
SET time_zone = "+00:00";


/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;

--
-- Database: `cohortos`
--

-- --------------------------------------------------------

--
-- Table structure for table `academicyear`
--

CREATE TABLE `academicyear` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `startsOn` date NOT NULL,
  `endsOn` date NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `academicyear`
--

INSERT INTO `academicyear` (`id`, `tenantId`, `name`, `startsOn`, `endsOn`) VALUES
('87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo852v10001vop83llujpif', '2027-28', '2027-01-01', '2027-12-31'),
('d2aec14b-79b4-461b-ac67-41cb066f622a', 'cmxo852v10001vop83llujpif', '2025-26', '2026-12-22', '2026-12-31');

-- --------------------------------------------------------

--
-- Table structure for table `attendance`
--

CREATE TABLE `attendance` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `occurredAt` datetime(3) NOT NULL,
  `direction` varchar(191) NOT NULL,
  `source` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `attendance`
--

INSERT INTO `attendance` (`id`, `tenantId`, `studentId`, `occurredAt`, `direction`, `source`) VALUES
('cmxo8534m000lvop8rxyyb04e', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', '2026-12-15 04:51:29.685', 'IN', 'DEMO_SEED'),
('cmxo853ey0018vop8qqjhj7yf', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853d00014vop80x4p9tjg', '2026-12-15 04:51:30.057', 'IN', 'DEMO_SEED');

-- --------------------------------------------------------

--
-- Table structure for table `auditevent`
--

CREATE TABLE `auditevent` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `action` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `auditevent`
--

INSERT INTO `auditevent` (`id`, `tenantId`, `actorId`, `action`, `createdAt`) VALUES
('cmxob7uuy0003vo9kt8197nak', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_SAVED:Cashfree', '2026-12-15 06:17:37.787'),
('cmxob84t40005vo9ku354ejit', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_REMOVED:Cashfree', '2026-12-15 06:17:50.680'),
('cmxob8dpd0009vo9k6nn4fmd3', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_SAVED:Cashfree', '2026-12-15 06:18:02.210'),
('cmxob8xj6000dvo9k1thcjqg0', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_SAVED:Stripe', '2026-12-15 06:18:27.907'),
('cmxob9e6n000fvo9kl8l4inzk', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_REMOVED:Stripe', '2026-12-15 06:18:49.487'),
('cmxob9tci000hvo9k45zos0r1', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'INTEGRATION_CONFIG_REMOVED:Cashfree', '2026-12-15 06:19:09.138'),
('cmxobe0e0000rvo9k662dryl2', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'STUDENT_REGISTERED', '2026-12-15 06:22:24.889'),
('cmxocsreb000vvo9k832a2iyy', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BATCH_CREATED', '2026-12-15 07:01:52.692'),
('cmxols7870001vojgn1hvxez4', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 11:13:23.095'),
('cmxom1dou0003vojgctgxukco', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 11:20:31.374'),
('cmxom22nw0005vojg9gjlr8yw', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 11:21:03.740'),
('cmxond8ap0001voo08608ih5l', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'STAFF_CREATED_DEMO-SID-0001', '2026-12-15 11:57:43.873'),
('cmxonei1g0003voo0ptqoc4lc', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 11:58:43.157'),
('cmxonxcmg0001vob8qdba4w6g', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 12:13:22.600'),
('cmxoo8esz0001vo5siwl9nrs7', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'STUDENT_CARD_UPDATED_1', '2026-12-15 12:21:58.643'),
('cmxooaot10003vo5sqsmigqn6', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TRANSFER_1', '2026-12-15 12:23:44.918'),
('cmxoob1330005vo5solon44fy', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TRANSFER_1', '2026-12-15 12:24:00.832'),
('cmxootba80001vom0u7l78fot', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 12:38:13.856'),
('cmxoou6qo0003vom0ijc3a6e9', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-15 12:38:54.624'),
('cmxop1nop0001vojwali3nzl7', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'CARD_COLORS_UPDATED', '2026-12-15 12:44:43.177'),
('cmxpyrw9t0001voas9uwmpu36', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'STUDENT_DEACTIVATED:cmxo8533b000hvop874vouswr:Course completed', '2026-12-16 10:04:50.081'),
('cmxpyued40003voas1d81806e', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'STUDENT_REACTIVATED:cmxo8533b000hvop874vouswr', '2026-12-16 10:06:46.840'),
('cmxpz9pfi0001vozc40lca5un', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_YEAR_CREATED:87fe805d-ee21-4a0f-8c68-35063498623f', '2026-12-16 10:18:41.022'),
('cmxpza2fw0003vozcxqqopncj', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_SUBJECT_CREATED:08fcdab8-ef43-4581-a3ca-e49631233824', '2026-12-16 10:18:57.884'),
('cmxpzact00005vozctczk2exz', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_ASSIGNMENT_CREATED:87fe805d-ee21-4a0f-8c68-35063498623f/cmxo85331000fvop8swy5zzy8/08fcdab8-ef43-4581-a3ca-e49631233824', '2026-12-16 10:19:11.317'),
('cmxpzatjd0007vozccjlho0al', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FACULTY_ASSIGNED:cmxo852zd0007vop8pxkog84a:ae873110-a529-4a37-826c-cd2b24b4eb15', '2026-12-16 10:19:33.001'),
('cmxpzxdcc0001voq89yvq5vaf', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_HOLIDAY:2026-12-17', '2026-12-16 10:37:05.100'),
('cmxpzyjt70003voq8tq0gnxvl', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:73edc06a-ba7f-4d87-b28f-b5f0244b82fc', '2026-12-16 10:38:00.140'),
('cmxq1zet90001voigyhszh59m', 'cmxo85355000ovop8vqpz7nz0', 'cmxo8536k000pvop8z12z0fqj', 'FEE_SCHEDULE_APEX-EID-0002', '2026-12-16 11:34:39.549'),
('cmxq1zeu20003voigl2uoz4z4', 'cmxo85355000ovop8vqpz7nz0', 'cmxo8536k000pvop8z12z0fqj', 'STUDENT_REGISTERED', '2026-12-16 11:34:39.578'),
('cmxq232u90005voigs6qz5f73', 'cmxo85355000ovop8vqpz7nz0', '126c03ff-68bb-433b-b446-8cbc8364ff8c', 'ACCOUNT_ACTIVATE', '2026-12-16 11:37:30.658'),
('cmxq2y8ye0007voigimsuq0ye', 'cmxo85355000ovop8vqpz7nz0', 'cmxo8536k000pvop8z12z0fqj', 'BRANDING_UPDATED', '2026-12-16 12:01:44.919'),
('cmxr2srmq0001vo1411npqbbt', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FEE_SCHEDULE_1', '2026-12-17 04:45:15.363'),
('cmxr2vqdw0003vo14fkkapo7o', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FEE_SCHEDULE_ST-001', '2026-12-17 04:47:33.717'),
('cmxr30dky0005vo14lgfjdwrd', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FEE_SCHEDULE_ST-001', '2026-12-17 04:51:10.403'),
('cmxr3cpi90001vokwvlm7w13o', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TUITION_MANUAL_CONFIRMED:3fb70213-9c1f-4bf4-990a-f0a98eda442a', '2026-12-17 05:00:45.729'),
('cmxrf43to0001voio0o4ogts1', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TUITION_MANUAL_CONFIRMED:30d8cb12-02d8-4686-9c2d-be455838a279', '2026-12-17 10:29:59.772'),
('cmxrf5eap0003voioargwcckk', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'REFUND_REQUESTED:b81965be-959a-4ea7-a5a7-004b6516e4fb', '2026-12-17 10:31:00.002'),
('cmxrie06l0001voi82jfxto9w', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:true:', '2026-12-17 12:01:40.461'),
('cmxriee6a0003voi8ntnql9ua', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:true:2000', '2026-12-17 12:01:58.594'),
('cmxrjqz9y0001vocgsf1q1hgu', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'ACADEMY_DEACTIVATED', '2026-12-17 12:39:45.430'),
('cmxrjr1gf0003vocg71ic2a1w', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'ACADEMY_ACTIVATED', '2026-12-17 12:39:48.256'),
('cmxshrc080001vomwlhdb5yxr', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'PAPER_SCHEDULED:db627c26-ba63-430d-b485-57e543740817', '2026-12-18 04:31:48.872'),
('cmxskgl620003vo6k8q5mvp7l', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'PAPER_KEY_CORRECTED:db627c26-ba63-430d-b485-57e543740817:1', '2026-12-18 05:47:26.378'),
('cmxskxl6a0005vo6k1ehldp1q', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'PAPER_SCHEDULED:3c0c7750-30f6-4789-b475-d1ae66de80ff', '2026-12-18 06:00:39.538'),
('cmxsmq8fs0001voqwyh4ijwyi', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BRANDING_UPDATED', '2026-12-18 06:50:55.672'),
('cmxso080v0001vo3gg3w6okof', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_ASSIGNMENT_CREATED:87fe805d-ee21-4a0f-8c68-35063498623f/cmxocsre8000tvo9kjvuy2bm5/08fcdab8-ef43-4581-a3ca-e49631233824', '2026-12-18 07:26:41.310'),
('cmxso0rrg0003vo3g5jvi3uz6', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TRANSFER_ST-001', '2026-12-18 07:27:06.893'),
('cmxsop6ph0005vo3g7wfzfzvw', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FACULTY_ASSIGNED:cmxo852zd0007vop8pxkog84a:76fc4633-2904-4c48-9bc9-6b09e65c3475', '2026-12-18 07:46:06.005'),
('cmxsor6nh0007vo3guepef2h2', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_STOP:73edc06a-ba7f-4d87-b28f-b5f0244b82fc:2027-01-01', '2026-12-18 07:47:39.246'),
('cmxsottq90009vo3g45xwvzlq', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:ccb19dd4-f3ae-43c0-9adf-c55fe3442e3e', '2026-12-18 07:49:42.466'),
('cmxssix3z0001vo2czjnmgob0', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'PAPER_SCHEDULED:60fef5c1-87de-4259-a175-da20c034d453', '2026-12-18 09:33:12.094'),
('cmxsunq6a0001vox0klukhl0k', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FACULTY_UNASSIGNED:cmxo852zd0007vop8pxkog84a:ae873110-a529-4a37-826c-cd2b24b4eb15', '2026-12-18 10:32:55.618'),
('cmxsvun890003vox0krg0brn8', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:true:false:', '2026-12-18 11:06:18.009'),
('cmxsvw03n0005vox00obruupz', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:true:true:', '2026-12-18 11:07:21.348'),
('cmxsvwff50007vox0n7m012mi', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:false:false:', '2026-12-18 11:07:41.202'),
('cmxsvwnic0009vox0uyrwmmmz', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'EXAM_SETTINGS:false:true:true:', '2026-12-18 11:07:51.684'),
('cmxsvwydd000bvox09tgdeq10', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'ACADEMY_DEACTIVATED', '2026-12-18 11:08:05.762'),
('cmxsvxc87000dvox0py977s0o', 'cmxo85355000ovop8vqpz7nz0', 'cmxo852up0000vop82gtrsser', 'ACADEMY_DEACTIVATED', '2026-12-18 11:08:23.720'),
('cmxsvysgm000fvox017gxdvpm', 'cmxo852v10001vop83llujpif', 'cmxo852up0000vop82gtrsser', 'ACADEMY_ACTIVATED', '2026-12-18 11:09:31.415'),
('cmxsvz95b000hvox0u3pebna2', 'cmxo85355000ovop8vqpz7nz0', 'cmxo852up0000vop82gtrsser', 'ACADEMY_ACTIVATED', '2026-12-18 11:09:53.039'),
('cmxwsbrai0001vons33ke7sqi', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'FACULTY_CREATED:DEMO-FID-0002', '2026-12-21 04:38:42.650'),
('cmxwsdmbo0003vons6luf3ueo', 'cmxo852v10001vop83llujpif', '8deed114-a8c8-4f6f-8137-ca2f9aca012f', 'ACCOUNT_ACTIVATE', '2026-12-21 04:40:09.541'),
('cmxwsfns60005vonslnxe125s', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_YEAR_CREATED:d2aec14b-79b4-461b-ac67-41cb066f622a', '2026-12-21 04:41:44.742'),
('cmxwsfuca0007vonsvzwni5ey', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_SUBJECT_CREATED:16edb5de-514c-4ffa-95fd-b8f8cce8facd', '2026-12-21 04:41:53.242'),
('cmxwsgte50009vonsl5wa95pa', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BATCH_CREATED', '2026-12-21 04:42:38.669'),
('cmxwshoqo000bvonsd2r7i2tc', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ACADEMIC_ASSIGNMENT_CREATED:d2aec14b-79b4-461b-ac67-41cb066f622a/13177d00-48c2-469a-86c5-85a12d02ab03/16edb5de-514c-4ffa-95fd-b8f8cce8facd', '2026-12-21 04:43:19.296'),
('cmxwt6j810001vor4lh95oco7', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BATCH_PLAN_UPDATED:cmxo85331000fvop8swy5zzy8:87fe805d-ee21-4a0f-8c68-35063498623f', '2026-12-21 05:02:38.546'),
('cmxwt8jzo0003vor4f5ag1prv', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:e9bba780-bbe6-4f85-a127-c26e78236b8d', '2026-12-21 05:04:12.853'),
('cmxwt8rod0005vor4zbrggeey', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:78edfe4c-238c-444c-b78d-97b5e3129311', '2026-12-21 05:04:22.814'),
('cmxwt9tfb0007vor4m45u29id', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'BATCH_PLAN_UPDATED:13177d00-48c2-469a-86c5-85a12d02ab03:d2aec14b-79b4-461b-ac67-41cb066f622a', '2026-12-21 05:05:11.735'),
('cmxwt9yuc0009vor43zhdurw7', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:ede5965c-6a8d-4529-9d1b-4a4d2da9ec0a', '2026-12-21 05:05:18.756'),
('cmxwta60k000bvor4eeoxkjoj', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TIMETABLE_SCHEDULE:4a45e019-3ccb-4783-b1f9-d948397da87d', '2026-12-21 05:05:28.052'),
('cmxwtboei000dvor48557x7s2', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TRANSFER_1', '2026-12-21 05:06:38.538'),
('cmxwtbuzi000fvor4pt6svwob', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'TRANSFER_ST-001', '2026-12-21 05:06:47.070'),
('cmxwule360001voiw11grr03s', 'cmxo852v10001vop83llujpif', '8deed114-a8c8-4f6f-8137-ca2f9aca012f', 'SYLLABUS_TOPICS_ADDED:cmxo85331000fvop8swy5zzy8:16edb5de-514c-4ffa-95fd-b8f8cce8facd', '2026-12-21 05:42:11.346'),
('cmxwulglf0003voiw8n7lr604', 'cmxo852v10001vop83llujpif', '8deed114-a8c8-4f6f-8137-ca2f9aca012f', 'SYLLABUS_TOPIC_REMOVED:b28cbb81-597b-40ae-8a21-b149971c8e5c', '2026-12-21 05:42:14.595');

-- --------------------------------------------------------

--
-- Table structure for table `authchallenge`
--

CREATE TABLE `authchallenge` (
  `id` char(64) NOT NULL,
  `kind` varchar(16) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `tenantId` varchar(191) DEFAULT NULL,
  `role` varchar(16) NOT NULL,
  `stateHash` char(64) NOT NULL,
  `codeHash` char(64) DEFAULT NULL,
  `triesLeft` int(11) NOT NULL,
  `expiresAt` datetime(3) NOT NULL,
  `phone` varchar(16) DEFAULT NULL,
  `mock` tinyint(1) NOT NULL DEFAULT 0,
  `sid` varchar(191) DEFAULT NULL,
  `studentVersion` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `batch`
--

CREATE TABLE `batch` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `program` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `batch`
--

INSERT INTO `batch` (`id`, `tenantId`, `name`, `program`) VALUES
('13177d00-48c2-469a-86c5-85a12d02ab03', 'cmxo852v10001vop83llujpif', 'Dopper', 'NEET'),
('cmxo85331000fvop8swy5zzy8', 'cmxo852v10001vop83llujpif', 'Class XI · Batch A', 'JEE Foundation'),
('cmxo853c50012vop8br8nmnl6', 'cmxo85355000ovop8vqpz7nz0', 'Class XI · Batch A', 'JEE Foundation'),
('cmxocsre8000tvo9kjvuy2bm5', 'cmxo852v10001vop83llujpif', 'Class XI · Batch B', 'NEET');

-- --------------------------------------------------------

--
-- Table structure for table `batchsubject`
--

CREATE TABLE `batchsubject` (
  `tenantId` varchar(191) NOT NULL,
  `yearId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `subjectId` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `batchsubject`
--

INSERT INTO `batchsubject` (`tenantId`, `yearId`, `batchId`, `subjectId`) VALUES
('cmxo852v10001vop83llujpif', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('cmxo852v10001vop83llujpif', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '16edb5de-514c-4ffa-95fd-b8f8cce8facd'),
('cmxo852v10001vop83llujpif', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxocsre8000tvo9kjvuy2bm5', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('cmxo852v10001vop83llujpif', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('cmxo852v10001vop83llujpif', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '16edb5de-514c-4ffa-95fd-b8f8cce8facd');

-- --------------------------------------------------------

--
-- Table structure for table `batchterm`
--

CREATE TABLE `batchterm` (
  `tenantId` varchar(191) NOT NULL,
  `yearId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `startsOn` date NOT NULL,
  `endsOn` date NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `batchterm`
--

INSERT INTO `batchterm` (`tenantId`, `yearId`, `batchId`, `startsOn`, `endsOn`) VALUES
('cmxo852v10001vop83llujpif', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '2027-01-01', '2027-12-31'),
('cmxo852v10001vop83llujpif', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '2026-12-22', '2026-12-31');

-- --------------------------------------------------------

--
-- Table structure for table `classmark`
--

CREATE TABLE `classmark` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `lessonId` varchar(191) NOT NULL,
  `date` char(10) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `version` int(11) NOT NULL,
  `status` varchar(10) NOT NULL,
  `source` varchar(10) NOT NULL,
  `reason` varchar(200) DEFAULT NULL,
  `actorId` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `enquiry`
--

CREATE TABLE `enquiry` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `code` varchar(191) NOT NULL,
  `creatorId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `mobile` varchar(16) NOT NULL,
  `program` varchar(191) NOT NULL,
  `followUp` varchar(10) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `studentId` varchar(191) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `enquirynote`
--

CREATE TABLE `enquirynote` (
  `id` varchar(191) NOT NULL,
  `enquiryId` varchar(191) NOT NULL,
  `authorId` varchar(191) NOT NULL,
  `note` varchar(500) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `enrollmentperiod`
--

CREATE TABLE `enrollmentperiod` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `started` datetime(3) DEFAULT NULL,
  `ended` datetime(3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `enrollmentperiod`
--

INSERT INTO `enrollmentperiod` (`id`, `tenantId`, `studentId`, `batchId`, `started`, `ended`) VALUES
('103b4a7e-bfd2-43f7-8be5-b612ab445337', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', '13177d00-48c2-469a-86c5-85a12d02ab03', '2026-12-21 05:06:46.763', NULL),
('165b6562-add5-4529-8293-016dbd79a939', 'cmxo852v10001vop83llujpif', 'cmxobe0cf000mvo9kvwqdltu9', '13177d00-48c2-469a-86c5-85a12d02ab03', '2026-12-21 05:06:38.297', NULL),
('285a9ca6-fa07-46a9-9bb7-c00d5a3abc27', 'cmxo85355000ovop8vqpz7nz0', '003b82c1-d372-4b50-a55d-6cc46b54fe8c', 'cmxo853c50012vop8br8nmnl6', '2026-12-16 11:34:39.541', NULL),
('4488aaa3-f87f-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', 'cmxo85331000fvop8swy5zzy8', NULL, '2026-12-18 07:27:06.846'),
('4488eec6-f87f-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'cmxobe0cf000mvo9kvwqdltu9', 'cmxo85331000fvop8swy5zzy8', NULL, '2026-12-15 12:23:44.854'),
('4488ef9c-f87f-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853d00014vop80x4p9tjg', 'cmxo853c50012vop8br8nmnl6', NULL, NULL),
('5322d86b-b717-4e38-bf5a-3ebb35387f85', 'cmxo852v10001vop83llujpif', 'cmxobe0cf000mvo9kvwqdltu9', 'cmxo85331000fvop8swy5zzy8', '2026-12-15 12:24:00.792', '2026-12-21 05:06:38.297'),
('a1e06976-dbf9-4f3c-b6ec-e41f425cfc2b', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', 'cmxocsre8000tvo9kjvuy2bm5', '2026-12-18 07:27:06.846', '2026-12-21 05:06:46.763'),
('d759ccb6-e977-471a-9670-79b31e40aa76', 'cmxo852v10001vop83llujpif', 'cmxobe0cf000mvo9kvwqdltu9', 'cmxocsre8000tvo9kjvuy2bm5', '2026-12-15 12:23:44.854', '2026-12-15 12:24:00.792');

-- --------------------------------------------------------

--
-- Table structure for table `examnoticeread`
--

CREATE TABLE `examnoticeread` (
  `tenantId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `notice` char(64) NOT NULL,
  `readAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `examnoticeread`
--

INSERT INTO `examnoticeread` (`tenantId`, `memberId`, `notice`, `readAt`) VALUES
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '039727f1a2c1097ffcaba7c78a308566179b948b5715ae8404e78ae96ce3563b', '2026-12-18 06:00:52.079'),
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '176b4cfa34576fb062e3f1a11afe4769e2981bfb3a04b7439aa89d9acfc978d6', '2026-12-18 04:42:09.356'),
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '1a17f91633fcc7477c2f14b079cc793d3beb004e795bfb3d48f54b5754ce204a', '2026-12-18 09:33:22.015'),
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '21db1a0d38753f08bf729f4be6d8e9c2cf92c8b1bb44431b1ae64a565f15cfbc', '2026-12-18 04:33:12.507'),
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '56e43458eb2a64ccb0a94a3d4793916f20f3015e03080d393a2efadeb92ac1c0', '2026-12-21 05:09:05.819'),
('cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', 'd7cbfe85cb39f80ad99213adbf1ff5bfd53a16ed538a7452c10d6ed08ae748ca', '2026-12-21 05:09:08.852'),
('cmxo852v10001vop83llujpif', 'cmxo8532t000dvop84sl2efzo', '4d9442ba8c3f9bb66677d0a5a3d6231c1f12fb4a8125c30c5fcdc8b37788581c', '2026-12-18 06:01:10.174'),
('cmxo852v10001vop83llujpif', 'cmxo8532t000dvop84sl2efzo', '54837503e0a39580f936a5d31bdc1369a2439e148fb40c8d250f21f33a7016ec', '2026-12-18 06:33:12.048'),
('cmxo852v10001vop83llujpif', 'cmxo8532t000dvop84sl2efzo', '5723b56bcec83667e941179c7aadc1cc00919cbec3ccd27aa74b891b7e9f43aa', '2026-12-18 06:33:14.663');

-- --------------------------------------------------------

--
-- Table structure for table `examresult`
--

CREATE TABLE `examresult` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `exam` varchar(191) NOT NULL,
  `score` int(11) NOT NULL,
  `maximum` int(11) NOT NULL,
  `publishedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `examresult`
--

INSERT INTO `examresult` (`id`, `tenantId`, `studentId`, `exam`, `score`, `maximum`, `publishedAt`) VALUES
('cmxo8534d000ivop8xox5fxk3', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', 'Practice test 01', 168, 300, '2026-12-08 04:51:29.675'),
('cmxo8534d000jvop87p6r6wv0', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', 'Practice test 02', 186, 300, '2026-12-15 04:51:29.675'),
('cmxo853e70015vop8s5hs829n', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853d00014vop80x4p9tjg', 'Practice test 01', 168, 300, '2026-12-08 04:51:30.030'),
('cmxo853e70016vop8mv4orjfl', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853d00014vop80x4p9tjg', 'Practice test 02', 186, 300, '2026-12-15 04:51:30.030');

-- --------------------------------------------------------

--
-- Table structure for table `extrarole`
--

CREATE TABLE `extrarole` (
  `memberId` varchar(191) NOT NULL,
  `role` enum('ADMIN','FACULTY','STUDENT','PARENT','STAFF') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `facultybatch`
--

CREATE TABLE `facultybatch` (
  `tenantId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `facultybatch`
--

INSERT INTO `facultybatch` (`tenantId`, `memberId`, `batchId`) VALUES
('cmxo852v10001vop83llujpif', 'cmxo852zd0007vop8pxkog84a', 'cmxo85331000fvop8swy5zzy8'),
('cmxo85355000ovop8vqpz7nz0', 'cmxo8538e000uvop8l3dxc2pd', 'cmxo853c50012vop8br8nmnl6');

-- --------------------------------------------------------

--
-- Table structure for table `guardianlink`
--

CREATE TABLE `guardianlink` (
  `tenantId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `guardianlink`
--

INSERT INTO `guardianlink` (`tenantId`, `memberId`, `studentId`) VALUES
('cmxo852v10001vop83llujpif', 'cmxo8532t000dvop84sl2efzo', 'cmxo8533b000hvop874vouswr'),
('cmxo852v10001vop83llujpif', 'cmxobe0dq000pvo9k6z5aohh5', 'cmxobe0cf000mvo9kvwqdltu9'),
('cmxo85355000ovop8vqpz7nz0', '3b94576a-921b-4617-ae07-1ca2a63363cb', '003b82c1-d372-4b50-a55d-6cc46b54fe8c'),
('cmxo85355000ovop8vqpz7nz0', 'cmxo853bv0010vop8qqizrzs8', 'cmxo853d00014vop80x4p9tjg');

-- --------------------------------------------------------

--
-- Table structure for table `holiday`
--

CREATE TABLE `holiday` (
  `tenantId` varchar(191) NOT NULL,
  `date` char(10) NOT NULL,
  `name` varchar(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `holiday`
--

INSERT INTO `holiday` (`tenantId`, `date`, `name`) VALUES
('cmxo852v10001vop83llujpif', '2026-12-17', 'Holiday');

-- --------------------------------------------------------

--
-- Table structure for table `identitycounter`
--

CREATE TABLE `identitycounter` (
  `tenantId` varchar(191) NOT NULL,
  `kind` enum('EID','FID','PID','SID','AID','ENQ') NOT NULL,
  `lastNumber` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `identitycounter`
--

INSERT INTO `identitycounter` (`tenantId`, `kind`, `lastNumber`) VALUES
('cmxo852v10001vop83llujpif', 'EID', 2),
('cmxo852v10001vop83llujpif', 'FID', 2),
('cmxo852v10001vop83llujpif', 'PID', 2),
('cmxo852v10001vop83llujpif', 'SID', 1),
('cmxo852v10001vop83llujpif', 'AID', 1),
('cmxo85355000ovop8vqpz7nz0', 'EID', 2),
('cmxo85355000ovop8vqpz7nz0', 'FID', 1),
('cmxo85355000ovop8vqpz7nz0', 'PID', 2),
('cmxo85355000ovop8vqpz7nz0', 'AID', 1);

-- --------------------------------------------------------

--
-- Table structure for table `installment`
--

CREATE TABLE `installment` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `due` varchar(10) NOT NULL,
  `paise` int(11) NOT NULL,
  `archiveKey` varchar(36) NOT NULL DEFAULT '',
  `version` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `installment`
--

INSERT INTO `installment` (`id`, `tenantId`, `studentId`, `due`, `paise`, `archiveKey`, `version`) VALUES
('07c681e4-3455-4def-b501-b31018524764', 'cmxo85355000ovop8vqpz7nz0', '003b82c1-d372-4b50-a55d-6cc46b54fe8c', '2027-02-15', 1500000, '', 0),
('092e5e07-c58a-43cf-9263-1e39d5d25280', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', '2026-12-18', 100000, '', 0),
('15b48c9d-6c1d-4525-bac7-c8164ec3b43e', 'cmxo85355000ovop8vqpz7nz0', '003b82c1-d372-4b50-a55d-6cc46b54fe8c', '2027-01-15', 1500000, '', 0),
('4d969788-cd92-49a4-b514-fbaef79d9c71', 'cmxo852v10001vop83llujpif', 'cmxo8533b000hvop874vouswr', '2026-12-17', 1500000, '', 0),
('72208675-a6d7-4338-be1a-264abf0c51ae', 'cmxo852v10001vop83llujpif', 'cmxobe0cf000mvo9kvwqdltu9', '2026-12-19', 1000000, '', 0),
('a78f5b08-550d-4ded-9add-559ef17e1c55', 'cmxo85355000ovop8vqpz7nz0', '003b82c1-d372-4b50-a55d-6cc46b54fe8c', '2027-03-15', 1500000, '', 0),
('cee96f60-52ab-454b-b51d-f5019c483513', 'cmxo85355000ovop8vqpz7nz0', '003b82c1-d372-4b50-a55d-6cc46b54fe8c', '2026-12-20', 1500000, '', 0);

-- --------------------------------------------------------

--
-- Table structure for table `installmentrevision`
--

CREATE TABLE `installmentrevision` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `installmentId` varchar(191) NOT NULL,
  `version` int(11) NOT NULL,
  `previousDue` varchar(10) NOT NULL,
  `previousPaise` int(11) NOT NULL,
  `action` varchar(10) NOT NULL,
  `reason` varchar(200) NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `integration`
--

CREATE TABLE `integration` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `provider` varchar(191) NOT NULL,
  `label` varchar(191) NOT NULL,
  `encryptedConfig` text NOT NULL,
  `updatedAt` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `lessoncancellation`
--

CREATE TABLE `lessoncancellation` (
  `tenantId` varchar(191) NOT NULL,
  `lessonId` varchar(191) NOT NULL,
  `date` char(10) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `loginsession`
--

CREATE TABLE `loginsession` (
  `id` varchar(191) NOT NULL,
  `digest` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `tenantId` varchar(191) DEFAULT NULL,
  `role` varchar(191) NOT NULL,
  `device` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `expires` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `loginsession`
--

INSERT INTO `loginsession` (`id`, `digest`, `userId`, `tenantId`, `role`, `device`, `createdAt`, `expires`) VALUES
('otp-82566d6c1293d9abe30b2d0ee4aaa8d12f411fc2fb126cc966ca1133c5a0d333', '94cd8cf9dd016da1d44db6f50ddc7d4e0db9c64e41b164b8bf3024b48daee3da', 'cmxo852up0000vop82gtrsser', NULL, 'PLATFORM', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-21 09:34:57.669', '2026-12-21 11:34:57.669'),
('otp-b32050c9ae11a31c42db5bfa16c15c596ea9fe2eef7b880ae7a246e7267f3006', '5a950f2f1a4127461650ada90d23174ffebd07dce8cd3d88805816fbc341b79a', 'cmxo852wm0002vop833edrztf', 'cmxo852v10001vop83llujpif', 'ADMIN', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36', '2026-12-21 09:35:37.912', '2026-12-21 11:35:37.911');

-- --------------------------------------------------------

--
-- Table structure for table `membership`
--

CREATE TABLE `membership` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `userId` varchar(191) NOT NULL,
  `role` enum('ADMIN','FACULTY','STUDENT','PARENT','STAFF') NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `membership`
--

INSERT INTO `membership` (`id`, `tenantId`, `userId`, `role`) VALUES
('3b94576a-921b-4617-ae07-1ca2a63363cb', 'cmxo85355000ovop8vqpz7nz0', '126c03ff-68bb-433b-b446-8cbc8364ff8c', 'PARENT'),
('3d659024-0303-41da-81fa-9cced8cbc451', 'cmxo85355000ovop8vqpz7nz0', '52b1c744-96b8-4068-95ec-10c236a916c3', 'STUDENT'),
('ab5c9212-d6b0-43df-8c8b-0deb1fe331c5', 'cmxo852v10001vop83llujpif', '947279f6-1f78-4688-9ba1-80853166bf1b', 'STAFF'),
('cmxo852xi0004vop8weor4bm1', 'cmxo852v10001vop83llujpif', 'cmxo852wm0002vop833edrztf', 'ADMIN'),
('cmxo852zd0007vop8pxkog84a', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'FACULTY'),
('cmxo85311000avop8vg67mz62', 'cmxo852v10001vop83llujpif', 'cmxo8530s0008vop8zsjg3vi6', 'STUDENT'),
('cmxo8532t000dvop84sl2efzo', 'cmxo852v10001vop83llujpif', 'cmxo8532j000bvop849d7fvzx', 'PARENT'),
('cmxo8536t000rvop82polacae', 'cmxo85355000ovop8vqpz7nz0', 'cmxo8536k000pvop8z12z0fqj', 'ADMIN'),
('cmxo8538e000uvop8l3dxc2pd', 'cmxo85355000ovop8vqpz7nz0', 'cmxo85386000svop8axhqqe7q', 'FACULTY'),
('cmxo853a6000xvop8ok5iqr5d', 'cmxo85355000ovop8vqpz7nz0', 'cmxo8539t000vvop8c57cfkf5', 'STUDENT'),
('cmxo853bv0010vop8qqizrzs8', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853bn000yvop8cyilcy31', 'PARENT'),
('cmxobe0cc000kvo9k6r9la4i4', 'cmxo852v10001vop83llujpif', 'cmxobe0c7000ivo9klj4a7dwf', 'STUDENT'),
('cmxobe0dq000pvo9k6z5aohh5', 'cmxo852v10001vop83llujpif', 'cmxobe0dp000nvo9klfkydkxa', 'PARENT'),
('fe39ebfe-429f-4902-a89c-2793d978e1a7', 'cmxo852v10001vop83llujpif', '8deed114-a8c8-4f6f-8137-ca2f9aca012f', 'FACULTY');

-- --------------------------------------------------------

--
-- Table structure for table `paper`
--

CREATE TABLE `paper` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `author` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `series` varchar(191) NOT NULL,
  `starts` datetime(3) NOT NULL,
  `ends` datetime(3) NOT NULL,
  `minutes` int(11) NOT NULL,
  `questions` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`questions`)),
  `released` tinyint(1) NOT NULL DEFAULT 0,
  `keyRevision` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `paper`
--

INSERT INTO `paper` (`id`, `tenantId`, `author`, `batchId`, `title`, `series`, `starts`, `ends`, `minutes`, `questions`, `released`, `keyRevision`) VALUES
('3c0c7750-30f6-4789-b475-d1ae66de80ff', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'cmxo85331000fvop8swy5zzy8', 'MOC Test', '', '2026-12-18 06:07:00.000', '2026-12-18 06:17:00.000', 10, '[{\"prompt\":\"What is the SI unit of electric current?\",\"type\":\"Single\",\"options\":[\"Volt\",\"Ampere\",\"Ohm\",\"Watt\"],\"key\":[\"Ampere\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"Which of the following are parts of a plant cell?\",\"type\":\"Multiple\",\"options\":[\"Cell wall\",\"Chloroplast\",\"Mitochondria\",\"Centriole\"],\"key\":[\"Cell wall\",\"Chloroplast\",\"Mitochondria\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"The acceleration due to gravity on the Moon is less than that on Earth.\",\"type\":\"Single\",\"options\":[\"True\",\"False\"],\"key\":[\"True\"],\"marks\":4,\"penalty\":0}]', 0, 0),
('60fef5c1-87de-4259-a175-da20c034d453', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'cmxo85331000fvop8swy5zzy8', 'Physics', '', '2026-12-18 09:35:00.000', '2026-12-18 09:40:00.000', 60, '[{\"prompt\":\"What is the functional unit of the kidney?\",\"subject\":\"Biology\",\"topic\":\"Nephron\",\"type\":\"Text\",\"options\":[],\"key\":[\"Nephron\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"A body travels 100 metres in 20 seconds. Calculate its average speed.\",\"subject\":\"Physics\",\"topic\":\"Newton’s Laws\",\"type\":\"Number\",\"options\":[],\"key\":[\"5\"],\"marks\":4,\"penalty\":1}]', 0, 0),
('db627c26-ba63-430d-b485-57e543740817', 'cmxo852v10001vop83llujpif', 'cmxo852z50005vop8f9b6osqa', 'cmxo85331000fvop8swy5zzy8', 'General Test', '', '2026-12-18 04:40:00.000', '2026-12-18 05:00:00.000', 20, '[{\"prompt\":\"How many chambers are present in the human heart?\",\"type\":\"Single\",\"options\":[\"2\",\"3\",\"4\",\"5\"],\"key\":[\"4\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"Which of the following are greenhouse gases?\",\"type\":\"Multiple\",\"options\":[\"CO₂\",\"CH₄\",\"O₂\",\"N₂O\"],\"key\":[\"CO₂\",\"CH₄\",\"N₂O\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"Oxygen is released during the process of photosynthesis.\",\"type\":\"Single\",\"options\":[\"True\",\"False\"],\"key\":[\"True\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"Which is the largest gland in the human body?\",\"type\":\"Text\",\"options\":[],\"key\":[\"Heart\"],\"marks\":4,\"penalty\":1},{\"prompt\":\"An object has a mass of 5 kg and an acceleration of 2 m/s². Calculate the force acting on it.\",\"type\":\"Number\",\"options\":[],\"key\":[\"10\"],\"marks\":4,\"penalty\":1}]', 0, 1);

-- --------------------------------------------------------

--
-- Table structure for table `paperkeycorrection`
--

CREATE TABLE `paperkeycorrection` (
  `id` varchar(191) NOT NULL,
  `paperId` varchar(191) NOT NULL,
  `revision` int(11) NOT NULL,
  `questionIndex` int(11) NOT NULL,
  `previousKey` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`previousKey`)),
  `newKey` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`newKey`)),
  `reason` varchar(500) NOT NULL,
  `actorId` varchar(191) NOT NULL,
  `actorName` varchar(191) NOT NULL,
  `changedCount` int(11) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `paperkeycorrection`
--

INSERT INTO `paperkeycorrection` (`id`, `paperId`, `revision`, `questionIndex`, `previousKey`, `newKey`, `reason`, `actorId`, `actorName`, `changedCount`, `createdAt`) VALUES
('cmxskgl5z0001vo6kuygqr0wf', 'db627c26-ba63-430d-b485-57e543740817', 1, 3, '[\"Liver\"]', '[\"Heart\"]', 'This is correct answer of this quesiton', 'cmxo852z50005vop8f9b6osqa', 'Riya Mehta', 1, '2026-12-18 05:47:26.375');

-- --------------------------------------------------------

--
-- Table structure for table `paperseat`
--

CREATE TABLE `paperseat` (
  `paperId` varchar(191) NOT NULL,
  `studentId` varchar(191) NOT NULL,
  `deadline` datetime(3) DEFAULT NULL,
  `answers` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL CHECK (json_valid(`answers`)),
  `submitted` datetime(3) DEFAULT NULL,
  `score` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `paperseat`
--

INSERT INTO `paperseat` (`paperId`, `studentId`, `deadline`, `answers`, `submitted`, `score`) VALUES
('3c0c7750-30f6-4789-b475-d1ae66de80ff', 'cmxo8533b000hvop874vouswr', '2026-12-18 06:17:00.000', '[[\"Ampere\"],[\"Cell wall\",\"Chloroplast\",\"Mitochondria\"],[\"True\"]]', '2026-12-18 06:17:03.403', 12),
('3c0c7750-30f6-4789-b475-d1ae66de80ff', 'cmxobe0cf000mvo9kvwqdltu9', NULL, NULL, NULL, NULL),
('60fef5c1-87de-4259-a175-da20c034d453', 'cmxobe0cf000mvo9kvwqdltu9', NULL, NULL, NULL, NULL),
('db627c26-ba63-430d-b485-57e543740817', 'cmxo8533b000hvop874vouswr', '2026-12-18 05:00:00.000', '[[\"4\"],[\"CO₂\",\"CH₄\",\"N₂O\"],[\"True\"],[\"Heart\"],[\"10 N\"]]', '2026-12-18 04:41:31.722', 15),
('db627c26-ba63-430d-b485-57e543740817', 'cmxobe0cf000mvo9kvwqdltu9', NULL, NULL, NULL, NULL);

-- --------------------------------------------------------

--
-- Table structure for table `program`
--

CREATE TABLE `program` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `program`
--

INSERT INTO `program` (`id`, `tenantId`, `name`) VALUES
('e4cebe4f-f935-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'JEE Foundation'),
('e4ced579-f935-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'NEET'),
('e4ced4ea-f935-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'JEE Foundation');

-- --------------------------------------------------------

--
-- Table structure for table `publicidentity`
--

CREATE TABLE `publicidentity` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `kind` enum('EID','FID','PID','SID','AID','ENQ') NOT NULL,
  `number` int(11) NOT NULL,
  `code` varchar(191) NOT NULL,
  `memberId` varchar(191) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `publicidentity`
--

INSERT INTO `publicidentity` (`id`, `tenantId`, `kind`, `number`, `code`, `memberId`) VALUES
('23a6b93d-b6b8-4083-8aba-2fc1884e535e', 'cmxo852v10001vop83llujpif', 'SID', 1, 'DEMO-SID-0001', 'ab5c9212-d6b0-43df-8c8b-0deb1fe331c5'),
('2d6b30a5-fb20-4272-bcf0-19c15ea01b31', 'cmxo85355000ovop8vqpz7nz0', 'EID', 2, 'APEX-EID-0002', '3d659024-0303-41da-81fa-9cced8cbc451'),
('921eca7d-e37a-4603-bded-5d33996c0603', 'cmxo85355000ovop8vqpz7nz0', 'PID', 2, 'APEX-PID-0002', '3b94576a-921b-4617-ae07-1ca2a63363cb'),
('b89b7b43-0951-43f1-b2d7-31a1b0b38328', 'cmxo852v10001vop83llujpif', 'FID', 2, 'DEMO-FID-0002', 'fe39ebfe-429f-4902-a89c-2793d978e1a7'),
('dd709491-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'AID', 1, 'DEMO-AID-0001', 'cmxo852xi0004vop8weor4bm1'),
('dd70f21f-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'FID', 1, 'DEMO-FID-0001', 'cmxo852zd0007vop8pxkog84a'),
('dd70f42a-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'EID', 1, 'DEMO-EID-0001', 'cmxo85311000avop8vg67mz62'),
('dd70f4ca-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'EID', 2, 'DEMO-EID-0002', 'cmxobe0cc000kvo9k6r9la4i4'),
('dd70f55b-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'PID', 1, 'DEMO-PID-0001', 'cmxo8532t000dvop84sl2efzo'),
('dd70f5f6-f85b-11f1-bdb2-480fcf577868', 'cmxo852v10001vop83llujpif', 'PID', 2, 'DEMO-PID-0002', 'cmxobe0dq000pvo9k6z5aohh5'),
('dd70f69a-f85b-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'AID', 1, 'APEX-AID-0001', 'cmxo8536t000rvop82polacae'),
('dd70f729-f85b-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'FID', 1, 'APEX-FID-0001', 'cmxo8538e000uvop8l3dxc2pd'),
('dd70f7be-f85b-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'EID', 1, 'APEX-EID-0001', 'cmxo853a6000xvop8ok5iqr5d'),
('dd70f851-f85b-11f1-bdb2-480fcf577868', 'cmxo85355000ovop8vqpz7nz0', 'PID', 1, 'APEX-PID-0001', 'cmxo853bv0010vop8qqizrzs8');

-- --------------------------------------------------------

--
-- Table structure for table `ratebucket`
--

CREATE TABLE `ratebucket` (
  `key` char(64) NOT NULL,
  `count` int(11) NOT NULL,
  `until` datetime(3) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `resource`
--

CREATE TABLE `resource` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `title` varchar(191) NOT NULL,
  `subject` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `resource`
--

INSERT INTO `resource` (`id`, `tenantId`, `batchId`, `title`, `subject`) VALUES
('cmxo8534w000nvop8fg2q7tjh', 'cmxo852v10001vop83llujpif', 'cmxo85331000fvop8swy5zzy8', 'Rotational motion practice sheet (sample record)', 'Physics'),
('cmxo853g6001avop86srzv07s', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853c50012vop8br8nmnl6', 'Rotational motion practice sheet (sample record)', 'Physics');

-- --------------------------------------------------------

--
-- Table structure for table `sandboxorder`
--

CREATE TABLE `sandboxorder` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `installmentId` varchar(191) NOT NULL,
  `version` int(11) NOT NULL,
  `payerId` varchar(191) NOT NULL,
  `gateway` varchar(16) NOT NULL,
  `configHash` char(64) NOT NULL,
  `paise` int(11) NOT NULL,
  `providerOrder` varchar(191) DEFAULT NULL,
  `payment` varchar(191) DEFAULT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'CREATING',
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `savedquestion`
--

CREATE TABLE `savedquestion` (
  `id` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `prompt` text NOT NULL,
  `question` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL CHECK (json_valid(`question`)),
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `student`
--

CREATE TABLE `student` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `enrollment` varchar(191) NOT NULL,
  `address` varchar(300) DEFAULT NULL,
  `birthDate` varchar(10) DEFAULT NULL,
  `photo` mediumtext DEFAULT NULL,
  `deactivatedAt` datetime(3) DEFAULT NULL,
  `inactiveReason` varchar(40) DEFAULT NULL,
  `statusVersion` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `student`
--

INSERT INTO `student` (`id`, `tenantId`, `memberId`, `batchId`, `enrollment`, `address`, `birthDate`, `photo`, `deactivatedAt`, `inactiveReason`, `statusVersion`) VALUES
('003b82c1-d372-4b50-a55d-6cc46b54fe8c', 'cmxo85355000ovop8vqpz7nz0', '3d659024-0303-41da-81fa-9cced8cbc451', 'cmxo853c50012vop8br8nmnl6', 'APEX-EID-0002', 'Gurugram Haryana 302030', '2005-09-07', 'data:image/jpeg;base64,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', NULL, NULL, 0),
('cmxo8533b000hvop874vouswr', 'cmxo852v10001vop83llujpif', 'cmxo85311000avop8vg67mz62', '13177d00-48c2-469a-86c5-85a12d02ab03', 'ST-001', NULL, NULL, NULL, NULL, NULL, 2),
('cmxo853d00014vop80x4p9tjg', 'cmxo85355000ovop8vqpz7nz0', 'cmxo853a6000xvop8ok5iqr5d', 'cmxo853c50012vop8br8nmnl6', 'ST-001', NULL, NULL, NULL, NULL, NULL, 0);
INSERT INTO `student` (`id`, `tenantId`, `memberId`, `batchId`, `enrollment`, `address`, `birthDate`, `photo`, `deactivatedAt`, `inactiveReason`, `statusVersion`) VALUES
('cmxobe0cf000mvo9kvwqdltu9', 'cmxo852v10001vop83llujpif', 'cmxobe0cc000kvo9k6r9la4i4', '13177d00-48c2-469a-86c5-85a12d02ab03', '1', 'VT Road Jaipur 302021', NULL, 'data:image/jpeg;base64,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', NULL, NULL, 0);

-- --------------------------------------------------------

--
-- Table structure for table `subject`
--

CREATE TABLE `subject` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `subject`
--

INSERT INTO `subject` (`id`, `tenantId`, `name`) VALUES
('16edb5de-514c-4ffa-95fd-b8f8cce8facd', 'cmxo852v10001vop83llujpif', 'Math'),
('08fcdab8-ef43-4581-a3ca-e49631233824', 'cmxo852v10001vop83llujpif', 'Physics');

-- --------------------------------------------------------

--
-- Table structure for table `syllabustopic`
--

CREATE TABLE `syllabustopic` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `yearId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `subjectId` varchar(191) NOT NULL,
  `title` varchar(120) NOT NULL,
  `completedAt` datetime(3) DEFAULT NULL,
  `completedBy` varchar(191) DEFAULT NULL,
  `version` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- --------------------------------------------------------

--
-- Table structure for table `teachingassignment`
--

CREATE TABLE `teachingassignment` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `yearId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `subjectId` varchar(191) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `teachingassignment`
--

INSERT INTO `teachingassignment` (`id`, `tenantId`, `memberId`, `yearId`, `batchId`, `subjectId`) VALUES
('55607be5-98d4-4e8c-bad0-daefa5c78c38', 'cmxo852v10001vop83llujpif', 'cmxo852zd0007vop8pxkog84a', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('6322f0b6-1ada-4c61-bf6f-f32122ea6b22', 'cmxo852v10001vop83llujpif', 'fe39ebfe-429f-4902-a89c-2793d978e1a7', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '16edb5de-514c-4ffa-95fd-b8f8cce8facd'),
('76fc4633-2904-4c48-9bc9-6b09e65c3475', 'cmxo852v10001vop83llujpif', 'cmxo852zd0007vop8pxkog84a', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxocsre8000tvo9kjvuy2bm5', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('997e3ed6-8ff2-48c6-8a4b-75bb4754f70f', 'cmxo852v10001vop83llujpif', 'cmxo852zd0007vop8pxkog84a', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '08fcdab8-ef43-4581-a3ca-e49631233824'),
('c26ce690-1960-41b4-887f-48e26d7d5c50', 'cmxo852v10001vop83llujpif', 'fe39ebfe-429f-4902-a89c-2793d978e1a7', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '16edb5de-514c-4ffa-95fd-b8f8cce8facd');

-- --------------------------------------------------------

--
-- Table structure for table `tenant`
--

CREATE TABLE `tenant` (
  `id` varchar(191) NOT NULL,
  `slug` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `displayName` varchar(191) NOT NULL,
  `tagline` varchar(191) NOT NULL DEFAULT 'Teach better. Manage smarter.',
  `primary` varchar(191) NOT NULL DEFAULT '#635BDF',
  `secondary` varchar(191) NOT NULL DEFAULT '#8270F5',
  `logoUrl` text DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `primaryText` varchar(7) DEFAULT NULL,
  `secondaryText` varchar(7) DEFAULT NULL,
  `cardPrimary` varchar(7) DEFAULT NULL,
  `cardSecondary` varchar(7) DEFAULT NULL,
  `cardText` varchar(7) DEFAULT NULL,
  `receiptCounter` int(11) NOT NULL DEFAULT 0,
  `examCredits` int(11) NOT NULL DEFAULT 0,
  `examGift` int(11) DEFAULT NULL,
  `examsEnabled` tinyint(1) NOT NULL DEFAULT 0,
  `school` tinyint(1) NOT NULL DEFAULT 0,
  `testsEnabled` tinyint(1) NOT NULL DEFAULT 0,
  `active` tinyint(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tenant`
--

INSERT INTO `tenant` (`id`, `slug`, `name`, `displayName`, `tagline`, `primary`, `secondary`, `logoUrl`, `createdAt`, `primaryText`, `secondaryText`, `cardPrimary`, `cardSecondary`, `cardText`, `receiptCounter`, `examCredits`, `examGift`, `examsEnabled`, `school`, `testsEnabled`, `active`) VALUES
('cmxo852v10001vop83llujpif', 'demo', 'Demo Learning Academy', 'Dummy Academy', 'JEE Advanced', '#713dff', '#f5f0ff', NULL, '2026-12-15 04:51:29.341', NULL, '#000000', '#ff6b6b', '#ff0000', '#ffffff', 2, 1998, 2000, 1, 0, 1, 1),
('cmxo85355000ovop8vqpz7nz0', 'apex', 'Apex Coaching', 'Apex Coaching', 'Teach better. Manage smarter.', '#4f38ff', '#8270F5', NULL, '2026-12-15 04:51:29.705', NULL, NULL, NULL, NULL, NULL, 0, 0, NULL, 0, 0, 0, 1);

-- --------------------------------------------------------

--
-- Table structure for table `timetablenotice`
--

CREATE TABLE `timetablenotice` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `title` varchar(120) NOT NULL,
  `kind` varchar(10) NOT NULL,
  `date` char(10) NOT NULL,
  `startTime` char(5) NOT NULL,
  `endTime` char(5) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `timetablenotice`
--

INSERT INTO `timetablenotice` (`id`, `tenantId`, `batchId`, `title`, `kind`, `date`, `startTime`, `endTime`, `createdAt`) VALUES
('01f480ee-c462-4ce3-ab30-bac35fe40248', 'cmxo852v10001vop83llujpif', 'cmxo85331000fvop8swy5zzy8', 'Math', 'scheduled', '2027-01-01', '09:00', '10:00', '2026-12-21 05:04:22.681'),
('07577118-061b-4041-88c2-5883407e7f5b', 'cmxo852v10001vop83llujpif', '13177d00-48c2-469a-86c5-85a12d02ab03', 'Physics', 'scheduled', '2026-12-22', '09:00', '10:00', '2026-12-21 05:05:18.752'),
('11cbc1ba-4b2c-48f4-bfa8-4ecb5a9446da', 'cmxo852v10001vop83llujpif', 'cmxo85331000fvop8swy5zzy8', 'Physics', 'scheduled', '2027-01-01', '10:00', '11:00', '2026-12-21 05:04:12.696'),
('fb78df8c-3a96-41ee-836d-43d8f94d5b31', 'cmxo852v10001vop83llujpif', '13177d00-48c2-469a-86c5-85a12d02ab03', 'Math', 'scheduled', '2026-12-22', '10:00', '11:00', '2026-12-21 05:05:27.754');

-- --------------------------------------------------------

--
-- Table structure for table `tuitionpayment`
--

CREATE TABLE `tuitionpayment` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `installmentId` varchar(191) NOT NULL,
  `reference` varchar(80) NOT NULL,
  `channel` varchar(16) NOT NULL,
  `paise` int(11) NOT NULL,
  `confirmedBy` varchar(191) NOT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `receiptNumber` int(11) NOT NULL,
  `issuer` varchar(191) NOT NULL,
  `studentName` varchar(191) NOT NULL,
  `studentCode` varchar(191) NOT NULL,
  `dueAtPayment` varchar(10) NOT NULL,
  `scheduledPaise` int(11) NOT NULL,
  `remainingPaise` int(11) NOT NULL,
  `refundedPaise` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tuitionpayment`
--

INSERT INTO `tuitionpayment` (`id`, `tenantId`, `installmentId`, `reference`, `channel`, `paise`, `confirmedBy`, `createdAt`, `receiptNumber`, `issuer`, `studentName`, `studentCode`, `dueAtPayment`, `scheduledPaise`, `remainingPaise`, `refundedPaise`) VALUES
('30d8cb12-02d8-4686-9c2d-be455838a279', 'cmxo852v10001vop83llujpif', '72208675-a6d7-4338-be1a-264abf0c51ae', '1234567890', 'CASH', 500000, 'cmxo852wm0002vop833edrztf', '2026-12-17 10:29:59.770', 2, 'Demo Learning Academy', 'Rohit', 'DEMO-EID-0002', '2026-12-19', 1000000, 500000, 0),
('3fb70213-9c1f-4bf4-990a-f0a98eda442a', 'cmxo852v10001vop83llujpif', '092e5e07-c58a-43cf-9263-1e39d5d25280', '123456', 'CASH', 100000, 'cmxo852wm0002vop833edrztf', '2026-12-17 05:00:45.722', 1, 'Demo Learning Academy', 'Aarav Sharma', 'DEMO-EID-0001', '2026-12-18', 100000, 0, 0);

-- --------------------------------------------------------

--
-- Table structure for table `tuitionrefund`
--

CREATE TABLE `tuitionrefund` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `paymentId` varchar(191) NOT NULL,
  `paise` int(11) NOT NULL,
  `reason` varchar(200) NOT NULL,
  `status` varchar(16) NOT NULL DEFAULT 'PENDING',
  `reference` varchar(80) DEFAULT NULL,
  `actorId` varchar(191) NOT NULL,
  `completedBy` varchar(191) DEFAULT NULL,
  `createdAt` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `completedAt` datetime(3) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `tuitionrefund`
--

INSERT INTO `tuitionrefund` (`id`, `tenantId`, `paymentId`, `paise`, `reason`, `status`, `reference`, `actorId`, `completedBy`, `createdAt`, `completedAt`) VALUES
('b81965be-959a-4ea7-a5a7-004b6516e4fb', 'cmxo852v10001vop83llujpif', '30d8cb12-02d8-4686-9c2d-be455838a279', 200000, 'Extra', 'PENDING', NULL, 'cmxo852wm0002vop833edrztf', NULL, '2026-12-17 10:30:59.998', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `user`
--

CREATE TABLE `user` (
  `id` varchar(191) NOT NULL,
  `email` varchar(191) NOT NULL,
  `name` varchar(191) NOT NULL,
  `passwordHash` varchar(191) NOT NULL,
  `platformOwner` tinyint(1) NOT NULL DEFAULT 0,
  `lastStep` int(11) NOT NULL DEFAULT 0,
  `mobile` varchar(16) DEFAULT NULL,
  `pending` tinyint(1) NOT NULL DEFAULT 0,
  `recovery` text DEFAULT NULL,
  `totp` text DEFAULT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `user`
--

INSERT INTO `user` (`id`, `email`, `name`, `passwordHash`, `platformOwner`, `lastStep`, `mobile`, `pending`, `recovery`, `totp`, `verified`) VALUES
('126c03ff-68bb-433b-b446-8cbc8364ff8c', 'mohitsharma@gmail.com', 'Mohit Sharma', '15eedb80633a4169175111cfa9f03682:c6a1268956fcd1ca45bb853bc25129de72e5060aecb5db1028fef2a634d5d78b761eba908007c8d985f60209af3b8363ea25072b0115fc464e3e217dfa1fccff', 0, 0, '8000415263', 0, NULL, NULL, 1),
('52b1c744-96b8-4068-95ec-10c236a916c3', 'ravi@gmail.com', 'Ravi Sharma', 'pending', 0, 0, '9000526341', 1, NULL, NULL, 0),
('8deed114-a8c8-4f6f-8137-ca2f9aca012f', 'jhon@gmail.com', 'Jhon', 'a3ec22ffc75e9307f357680075c1ea26:532e4fb57a6d4b8eb4f6559b61985cf4da61678775945750370792ea501616e86a6c733753a70e0f8890ac798c322d7b9c2155afa119ac66b137b232e85d3ea6', 0, 0, '9460140032', 0, NULL, NULL, 1),
('947279f6-1f78-4688-9ba1-80853166bf1b', 'pk@gmail.com', 'PK', 'pending', 0, 0, '9876543210', 1, NULL, NULL, 0),
('cmxo852up0000vop82gtrsser', 'owner@cohortos.test', 'Platform owner', '65287b12d7efdcfe17bd018bc4ad18ea:3d5a49ccb6a9437e9eb4e219dd3bff75d089eb1e4533e4cc58f5546d2b760ab4486d896232a1263651c98cd4c7018b3f2bdcdcd4cb47c4bf669d94636443d713', 1, 0, NULL, 0, '[\"adb918488f64144a1aad6096509c5d48115c641d5e78b021d187fe73e1363aef\",\"cf97c4f4fe34755add6c51efb2e5c6b948c949f1136bc731b20e3d5518516077\",\"d85defd8ca681e461d164979063d2bf62ea958ea93f8f88dc23afcc074a178d8\",\"e1261dc401910f3122d307e4d168809bdd85487983565e55cd53a33e73ba156a\",\"cc3066d7502be12fb7e772e58eecb5c62844d254d6bde56b561b19ef70357464\",\"b2d6ce7e6e59b2eb1e5aefc718fb85b325eb626939dd9633cab1b459e2037ea8\",\"e6f3ab82ca1639c557de28a243ddd1f5e34939cb99fef9fe825a8d770a98d8f4\",\"ec5f553269e9a0c8d14b34f5d7eec415ae61eafdccf4a25500892f267c026b7a\"]', NULL, 0),
('cmxo852wm0002vop833edrztf', 'admin@demo.test', 'Academy administrator', '47e11c52f33f551122ef6aa26f192a01:98492cbb1ea663a5761b816911c2fc81e387709d9e5e6cb47e4dc7a116b29c427e329d265462fe3c05169eb146cd0cf7ab6680620f14bb342a7021a0c887c452', 0, 59911149, NULL, 0, '[\"5883d1af63dcdc4a0b3c7f4752ae668a131668f2c506abe2d8e4834b310d37a9\",\"aedb35e51f672e1e08e68c6e9b91743d50ddef416026a268de1265684b63f05f\",\"8e9744edfb859514e05bf169180e18b944f2eb4745713b21be349b79c6fbc285\",\"f3750991558094b02e0e67962975a204b20173d026467000ee414db55a85f9d2\",\"ef9578398aae27584f22ca5d46d07940fae1a6af3077a7fd518ad5f5093b9a0c\",\"da4e5a6a92b146cb44a207d9ca6c1f142874b2279456b35075de9f2e7613edbb\",\"15393f0ad0a15b450008665d1ad2fff58c97cbb6ac4f5b8450e750680fe8606e\",\"7af353f16cb0d7fe8f2e8c9febcc22eb6e2307b5d4be2affa821e6ed3c7bcee9\"]', '8nk0BOOac5HmEU7fPaJQS3nxPQT50nX+QHugyBictT+plLSY8Mel+shVli5I4x5V0HcndlLCLi3Csyxh', 0),
('cmxo852z50005vop8f9b6osqa', 'faculty@demo.test', 'Riya Mehta', 'd6652b7b4698900a9adb2b7664fe355e:35ac03df48165aed080a864b89bf4b3f8f5b17a6155786c018b1c5f1f4b6f985a213837bebd13df3c6398d4826582dfdaa377092b7e99e6fe963b187b236425b', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxo8530s0008vop8zsjg3vi6', 'student@demo.test', 'Aarav Sharma', '972cb29f9206770417d20ba77e3f1661:308b5d92e512fe426b43803bcb204fa7b1196546309db3691ec3ee195989d3a3c0dc3229c16ff86454c13862a8d5d34c07cb3a7197ad8921984962ca054fd131', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxo8532j000bvop849d7fvzx', 'parent@demo.test', 'Neha Sharma', '729cffee14cfbccbb038ef098eebb759:5335222bfb46d43ec186d26df57b8524be3424f914903cf9b5123bb0db1dadb9db02f9670da0749a287b406f3c76275ed390a04e8b7a9c410a37f2823ca9e165', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxo8536k000pvop8z12z0fqj', 'admin@apex.test', 'Academy administrator', 'b12f760f5aeea3c3454560f660c8a7fd:2d354ea8ad820eb765642b36c180849a60bf38a4cde6c3f3fdef82ce791b64a5c8a4400cfb7d79f016af37ebfb3d4d0e19177dafbb68010b1bb3e96fb53045c1', 0, 0, NULL, 0, '[\"44b4c36304653fc73afb83a91a7ad0a41b195dafb4a017ef0069d75b3635fad4\",\"3ce91d3ab29bbc7f6a2040dde6d4fe0422982db6d014530054ab1a400126f1cf\",\"d00afb56982657134c58b8962833ef43f91f772e265d6c68220a639c9c28a383\",\"95b201c66e22e65bab5c3a13dcc8036c4dd92fff7dd69392dcf9b7275c12108b\",\"2ce4b6f718dd127d07ec2bfbe38fb39ed341fc3264f164d4733f4b670165f283\",\"e3b98207c57731da2de9350e2196d67e118f1a57bbfa1c83a0a8c8b8a5a012c0\",\"cdb1486ca163e0c2a5f09a752ea7dd75a41f18f75be3a2cd0419a34891faf7a0\",\"83ae00235fbc2335bd512098360e5c4ec1be9e1097461f0692efe09bdc688b31\"]', NULL, 0),
('cmxo85386000svop8axhqqe7q', 'faculty@apex.test', 'Riya Mehta', '3295b5da033e7bda447a60fd97354084:67b5d6788a966f43c63f39cf1dfbd4d914c20983136932e44df261862e2a2f1d93d4bab7028789e5ca1e005334d664993e9897b73f03307cff2faea754025c45', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxo8539t000vvop8c57cfkf5', 'student@apex.test', 'Aarav Sharma', '6da9bd40a577f9a0094ffc7e646f6e21:2822e185ea3075007a0c1de01007299ae0ec3dbec1c10184f389236f0e0cc6cb0a2018b0865cc2b6c695533d99fb3ae0714c12eaf0e7c1d504b575628744aac0', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxo853bn000yvop8cyilcy31', 'parent@apex.test', 'Neha Sharma', '907bbc825261fe1f8d5d353cbfb1eb2f:4407f2f9bdfea67108f9ec7265789943253dd343b1ceab8e4d85067c271aae9c0dbc4e944abb5aa666c333ddd75d319a538a0e7767bbb1079e6b75816de42c83', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxobe0c7000ivo9klj4a7dwf', 'rohit@gmail.com', 'Rohit', '1d8486fbb92cbf23c76bec3e7df60fbc:de40958ca7ed995d684081bfaf6fdf015726b83a2f9f28975e808af11baac0772ce1d55e77cf709b9c6eac7a83f08b7010a3e362f0cffc0b84818731cd6e1234', 0, 0, NULL, 0, NULL, NULL, 0),
('cmxobe0dp000nvo9klfkydkxa', 'rohitparent@gmail.com', 'Rohit Father', 'c2f88207113e79ec27dcc36a76a57c36:aa7fb7278a836afe8f5c4d4c8d18c678b6312713e27df07c6028ecac6bafc5395a3df4dc72a95ef8ff635733f43710c7f20102d1b438c0f2d04ea9bf3bc9e243', 0, 0, NULL, 0, NULL, NULL, 0);

-- --------------------------------------------------------

--
-- Table structure for table `weeklylesson`
--

CREATE TABLE `weeklylesson` (
  `id` varchar(191) NOT NULL,
  `tenantId` varchar(191) NOT NULL,
  `assignmentId` varchar(191) NOT NULL,
  `memberId` varchar(191) NOT NULL,
  `yearId` varchar(191) NOT NULL,
  `batchId` varchar(191) NOT NULL,
  `subjectId` varchar(191) NOT NULL,
  `weekday` int(11) NOT NULL,
  `firstDate` char(10) NOT NULL,
  `lastDate` char(10) NOT NULL,
  `startTime` char(5) NOT NULL,
  `endTime` char(5) NOT NULL,
  `stoppedOn` char(10) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `weeklylesson`
--

INSERT INTO `weeklylesson` (`id`, `tenantId`, `assignmentId`, `memberId`, `yearId`, `batchId`, `subjectId`, `weekday`, `firstDate`, `lastDate`, `startTime`, `endTime`, `stoppedOn`) VALUES
('4a45e019-3ccb-4783-b1f9-d948397da87d', 'cmxo852v10001vop83llujpif', '6322f0b6-1ada-4c61-bf6f-f32122ea6b22', 'fe39ebfe-429f-4902-a89c-2793d978e1a7', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '16edb5de-514c-4ffa-95fd-b8f8cce8facd', 2, '2026-12-22', '2026-12-29', '10:00', '11:00', NULL),
('73edc06a-ba7f-4d87-b28f-b5f0244b82fc', 'cmxo852v10001vop83llujpif', 'ae873110-a529-4a37-826c-cd2b24b4eb15', 'cmxo852zd0007vop8pxkog84a', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '08fcdab8-ef43-4581-a3ca-e49631233824', 5, '2027-01-01', '2027-12-31', '09:00', '10:00', '2026-12-18'),
('78edfe4c-238c-444c-b78d-97b5e3129311', 'cmxo852v10001vop83llujpif', 'c26ce690-1960-41b4-887f-48e26d7d5c50', 'fe39ebfe-429f-4902-a89c-2793d978e1a7', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '16edb5de-514c-4ffa-95fd-b8f8cce8facd', 5, '2027-01-01', '2027-12-31', '09:00', '10:00', NULL),
('ccb19dd4-f3ae-43c0-9adf-c55fe3442e3e', 'cmxo852v10001vop83llujpif', '76fc4633-2904-4c48-9bc9-6b09e65c3475', 'cmxo852zd0007vop8pxkog84a', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxocsre8000tvo9kjvuy2bm5', '08fcdab8-ef43-4581-a3ca-e49631233824', 5, '2027-01-01', '2027-12-31', '09:00', '10:00', NULL),
('e9bba780-bbe6-4f85-a127-c26e78236b8d', 'cmxo852v10001vop83llujpif', '55607be5-98d4-4e8c-bad0-daefa5c78c38', 'cmxo852zd0007vop8pxkog84a', '87fe805d-ee21-4a0f-8c68-35063498623f', 'cmxo85331000fvop8swy5zzy8', '08fcdab8-ef43-4581-a3ca-e49631233824', 5, '2027-01-01', '2027-12-31', '10:00', '11:00', NULL),
('ede5965c-6a8d-4529-9d1b-4a4d2da9ec0a', 'cmxo852v10001vop83llujpif', '997e3ed6-8ff2-48c6-8a4b-75bb4754f70f', 'cmxo852zd0007vop8pxkog84a', 'd2aec14b-79b4-461b-ac67-41cb066f622a', '13177d00-48c2-469a-86c5-85a12d02ab03', '08fcdab8-ef43-4581-a3ca-e49631233824', 2, '2026-12-22', '2026-12-29', '09:00', '10:00', NULL);

-- --------------------------------------------------------

--
-- Table structure for table `_prisma_migrations`
--

CREATE TABLE `_prisma_migrations` (
  `id` varchar(36) NOT NULL,
  `checksum` varchar(64) NOT NULL,
  `finished_at` datetime(3) DEFAULT NULL,
  `migration_name` varchar(255) NOT NULL,
  `logs` text DEFAULT NULL,
  `rolled_back_at` datetime(3) DEFAULT NULL,
  `started_at` datetime(3) NOT NULL DEFAULT current_timestamp(3),
  `applied_steps_count` int(10) UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

--
-- Dumping data for table `_prisma_migrations`
--

INSERT INTO `_prisma_migrations` (`id`, `checksum`, `finished_at`, `migration_name`, `logs`, `rolled_back_at`, `started_at`, `applied_steps_count`) VALUES
('017fa72d-1ffd-483b-9de7-3c1440fe1f44', '74c2e5a8f34ea51cf089881bf7d00b6a8fdea98e89fe6ad1e23e6d5b9f5cc34f', '2026-12-15 12:40:39.253', '202612150007_card_colors', NULL, NULL, '2026-12-15 12:40:39.193', 1),
('08053e8d-33bf-4c75-b348-857b7a5fb9a1', '20b8d6365b91e453e7e604c41dad898558ae0a795456ed4ee1de0cde41496e25', '2026-12-17 05:35:20.247', '202612170003_tuition_receipts', NULL, NULL, '2026-12-17 05:35:19.605', 1),
('124be3de-a5dc-461f-9584-f15a26b8cd1a', 'd9dfb132707135871164a8eebd3818c6b17abc192824a2f0fe84d019866fc9dd', '2026-12-15 11:50:11.275', '202612150004_staff_enquiries', NULL, NULL, '2026-12-15 11:50:09.733', 1),
('1e677442-fc25-4e44-a450-d9933f6e68a8', 'b22f18855159ae43ecd49267e7680651d290d3014aeceed0344ab230dc508025', '2026-12-18 04:20:28.008', '202612180001_question_bank', NULL, NULL, '2026-12-18 04:20:27.875', 1),
('2a18e7a7-57ae-4ead-9015-381d22c3ed92', '1f01f00a69863c50109f15ac0f5b457daa0b3fe367c835f1419f343b90c972d4', '2026-12-16 09:48:37.599', '202612160001_academics', NULL, NULL, '2026-12-16 09:48:36.266', 1),
('325cc76f-3745-4d00-9c98-06eec3207817', 'b12ff4bcd0207588b639af3ed915f7f654beff8784b02aeec1800c38ee1231ed', '2026-12-16 10:12:04.904', '202612160003_faculty', NULL, NULL, '2026-12-16 10:11:55.192', 1),
('52cb590b-8a1d-4519-99c6-22f89b608567', '4fcbaf7a82700b7cb19603f8c333aeed8462e2c09eea5a565ccf207d3e9cddf2', '2026-12-15 07:47:54.669', '00000000000000_baseline', '', NULL, '2026-12-15 07:47:54.669', 0),
('58e91900-356f-4429-a90c-030fb8dd5f1e', '2e85e6d399e2421f9d2a329d25efbbfffc2211efac49728faacc264dd9d9048c', '2026-12-17 12:36:35.570', '202612170009_academy_active', NULL, NULL, '2026-12-17 12:36:35.526', 1),
('61831c25-b2ff-4e07-99a4-3234f1fee582', 'be79cb82e1476cd17b8874624ddba60c0f6b6c193cbd2e886d77a35c558f288d', '2026-12-17 11:53:15.482', '202612170006_papers', NULL, NULL, '2026-12-17 11:53:15.091', 1),
('61c7da8a-33ee-48ce-bcc5-630af1e2a642', 'e7b4a7ea5673d41ca2251aefdbdaef5fba7e05fc88c748c6d2bdec664678d786', '2026-12-21 10:24:39.605', '202612210003_durable_auth', NULL, NULL, '2026-12-21 10:24:39.099', 1),
('666abf08-4815-4eeb-a109-a72c1e0e2d3f', '0f1580001a064fd8ac2eeaafc63ec813080e96eb9de11ec75cb98d14f33a2f49', '2026-12-17 04:36:50.578', '202612170001_tuition', NULL, NULL, '2026-12-17 04:36:50.047', 1),
('6c1cca9c-e867-4ad3-9bf3-19c774457b43', 'd363c22f52179eefe5221c0e2d0277924a6c897a412b4be36aa33b718c331683', '2026-12-15 07:47:57.479', '202612150001_public_identities', NULL, NULL, '2026-12-15 07:47:56.584', 1),
('719c75e4-0b07-468d-8e45-9e6148ea6808', 'da58a74361d3b3ee11b43bb8ecdb436b2307d807f5dfcd83255e79c5b83c7aad', '2026-12-17 10:24:54.563', '202612170005_tuition_refunds', NULL, NULL, '2026-12-17 10:24:54.408', 1),
('76d45602-e535-4add-b348-d376273df12d', 'e242ad349db4e0ff6e88b5aa668edb9def983fa5d08a4963f96e1c31894d09c8', '2026-12-15 11:08:42.101', '202612150002_brand_foregrounds', NULL, NULL, '2026-12-15 11:08:42.045', 1),
('8505a06f-3f3d-4a1e-95c7-da734edb24f9', '64b5b5c658a61063be85f0825088760951dc4dbc10c75b68eef02d3f535101f3', '2026-12-15 12:17:10.762', '202612150006_student_photo', NULL, NULL, '2026-12-15 12:17:10.713', 1),
('8920a22d-7038-4e02-b596-a6a6a1ea356e', '8dc5ee46f6460a79be7face1c04ad667d2d652ce167a5976e86337cd37ac06c8', '2026-12-15 12:01:22.589', '202612150005_admission', NULL, NULL, '2026-12-15 12:01:21.891', 1),
('8bea09e5-79ff-413b-98e1-8e153e9b40f4', 'ac001d547635f2e611f2508166470caab37d232b80322ca139fe71774cd6bbb1', '2026-12-15 11:23:08.726', '202612150003_auth', NULL, NULL, '2026-12-15 11:23:08.275', 1),
('9ccda9f0-4196-4173-93fc-348dded1433a', '565ec65e7f7da8f4f28ed911cec6de3fc77c5de9d79fdcf5687bf12ce3faa159', '2026-12-17 12:24:27.547', '202612170008_notice_reads', NULL, NULL, '2026-12-17 12:24:27.469', 1),
('a31fb64a-e459-43b2-8595-874c47f2da7d', '76e8a7f0d41fd193cef006846048209aaa2c80612f7d14f20993e590ef604673', '2026-12-21 04:56:12.755', '202612210001_batch_terms', NULL, NULL, '2026-12-21 04:56:12.468', 1),
('afbeb392-936e-4776-be43-b1c92cfc03a8', 'de73ea589a00db2ab0803e8a6bf99b510749d70d5515284300aaa48465558132', '2026-12-18 10:33:31.985', '202612180003_timetable_notices', NULL, NULL, '2026-12-18 10:33:31.848', 1),
('afec4680-32ec-42ad-b249-6421d64dc36a', 'b89b8fedcc749e17c71e897a07807394fb39fea80005406233fad67fabf98cf9', '2026-12-18 05:44:55.650', '202612180002_exam_key_corrections', NULL, NULL, '2026-12-18 05:44:55.563', 1),
('c5cc5850-977a-4ec2-9155-85a8a7ffc283', 'b3b4036ced90003f9965b293a793d3aefc62442b980471ddae1e12882cb1c09c', '2026-12-21 05:24:55.873', '202612210002_syllabus_topics', NULL, NULL, '2026-12-21 05:24:55.772', 1),
('d06e9427-3572-45d8-bb44-7f76eb2aeb58', '9b9eaa81bdd3078ad18a49659a39beca810831c1d366f99cefb19fff9294d77d', '2026-12-16 10:01:18.769', '202612160002_student_status', NULL, NULL, '2026-12-16 10:01:18.013', 1),
('d372a160-259a-4a70-82ac-76d2704fac64', '196e03ec3eff07ac53b191cee6a94a90c586e8a0bad447480306e9fb759d1976', '2026-12-17 12:13:48.036', '202612170007_test_access', NULL, NULL, '2026-12-17 12:13:47.957', 1),
('d5a5df8b-3328-4b53-8015-848fd6b75aac', 'c515e14eb95273eb192188bbf828382da03ac094d04d3490aa1bceb5302c7ce5', '2026-12-16 10:30:25.942', '202612160004_timetable', NULL, NULL, '2026-12-16 10:30:23.599', 1),
('dcb6993a-8a44-4cc7-a810-82232b1e5961', 'f6702a379ffbca2c29e858ef36ba6d9ad0555a2522363c453a0720c8bb49f307', '2026-12-17 04:57:21.595', '202612170002_installment_revisions', NULL, NULL, '2026-12-17 04:57:20.932', 1),
('f898fced-3251-4d11-b7a0-7e5ccb69943d', '26a0ea98f613af07d9a4b16e0bb3613fb69b7f66fdb19aa3bc8fb92cbe9323d6', '2026-12-16 11:03:35.624', '202612160005_class_marks', NULL, NULL, '2026-12-16 11:03:35.215', 1),
('fbde0463-aa74-494f-a01e-2e4cdc4ecad9', '5b4c00ce13445a51b600c3e5a6ab69552c5f726c6abf63329bca1a33649e80cc', '2026-12-17 05:59:35.632', '202612170004_sandbox_orders', NULL, NULL, '2026-12-17 05:59:32.605', 1);

--
-- Indexes for dumped tables
--

--
-- Indexes for table `academicyear`
--
ALTER TABLE `academicyear`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `AcademicYear_tenantId_id_key` (`tenantId`,`id`),
  ADD UNIQUE KEY `AcademicYear_tenantId_name_key` (`tenantId`,`name`),
  ADD UNIQUE KEY `AcademicYear_tenantId_startsOn_endsOn_key` (`tenantId`,`startsOn`,`endsOn`);

--
-- Indexes for table `attendance`
--
ALTER TABLE `attendance`
  ADD PRIMARY KEY (`id`),
  ADD KEY `Attendance_tenantId_occurredAt_idx` (`tenantId`,`occurredAt`),
  ADD KEY `Attendance_tenantId_studentId_fkey` (`tenantId`,`studentId`);

--
-- Indexes for table `auditevent`
--
ALTER TABLE `auditevent`
  ADD PRIMARY KEY (`id`),
  ADD KEY `AuditEvent_tenantId_createdAt_idx` (`tenantId`,`createdAt`);

--
-- Indexes for table `authchallenge`
--
ALTER TABLE `authchallenge`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `AuthChallenge_userId_kind_key` (`userId`,`kind`),
  ADD KEY `AuthChallenge_tenantId_idx` (`tenantId`),
  ADD KEY `AuthChallenge_expiresAt_idx` (`expiresAt`);

--
-- Indexes for table `batch`
--
ALTER TABLE `batch`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Batch_tenantId_id_key` (`tenantId`,`id`),
  ADD UNIQUE KEY `Batch_tenantId_name_key` (`tenantId`,`name`),
  ADD KEY `Batch_tenantId_program_fkey` (`tenantId`,`program`);

--
-- Indexes for table `batchsubject`
--
ALTER TABLE `batchsubject`
  ADD PRIMARY KEY (`tenantId`,`yearId`,`batchId`,`subjectId`),
  ADD KEY `BatchSubject_tenantId_batchId_idx` (`tenantId`,`batchId`),
  ADD KEY `BatchSubject_tenantId_subjectId_idx` (`tenantId`,`subjectId`);

--
-- Indexes for table `batchterm`
--
ALTER TABLE `batchterm`
  ADD PRIMARY KEY (`tenantId`,`yearId`,`batchId`),
  ADD KEY `BatchTerm_tenantId_batchId_idx` (`tenantId`,`batchId`);

--
-- Indexes for table `classmark`
--
ALTER TABLE `classmark`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `class_mark_revision` (`tenantId`,`lessonId`,`date`,`studentId`,`version`),
  ADD KEY `ClassMark_tenantId_studentId_date_idx` (`tenantId`,`studentId`,`date`),
  ADD KEY `ClassMark_tenantId_date_idx` (`tenantId`,`date`);

--
-- Indexes for table `enquiry`
--
ALTER TABLE `enquiry`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Enquiry_tenantId_code_key` (`tenantId`,`code`),
  ADD UNIQUE KEY `Enquiry_tenantId_studentId_key` (`tenantId`,`studentId`),
  ADD KEY `Enquiry_tenantId_creatorId_createdAt_idx` (`tenantId`,`creatorId`,`createdAt`);

--
-- Indexes for table `enquirynote`
--
ALTER TABLE `enquirynote`
  ADD PRIMARY KEY (`id`),
  ADD KEY `EnquiryNote_enquiryId_createdAt_idx` (`enquiryId`,`createdAt`);

--
-- Indexes for table `enrollmentperiod`
--
ALTER TABLE `enrollmentperiod`
  ADD PRIMARY KEY (`id`),
  ADD KEY `EnrollmentPeriod_tenantId_studentId_ended_idx` (`tenantId`,`studentId`,`ended`),
  ADD KEY `EnrollmentPeriod_tenantId_batchId_fkey` (`tenantId`,`batchId`);

--
-- Indexes for table `examnoticeread`
--
ALTER TABLE `examnoticeread`
  ADD PRIMARY KEY (`tenantId`,`memberId`,`notice`);

--
-- Indexes for table `examresult`
--
ALTER TABLE `examresult`
  ADD PRIMARY KEY (`id`),
  ADD KEY `ExamResult_tenantId_publishedAt_idx` (`tenantId`,`publishedAt`),
  ADD KEY `ExamResult_tenantId_studentId_fkey` (`tenantId`,`studentId`);

--
-- Indexes for table `extrarole`
--
ALTER TABLE `extrarole`
  ADD PRIMARY KEY (`memberId`,`role`);

--
-- Indexes for table `facultybatch`
--
ALTER TABLE `facultybatch`
  ADD PRIMARY KEY (`tenantId`,`memberId`,`batchId`),
  ADD KEY `FacultyBatch_tenantId_batchId_fkey` (`tenantId`,`batchId`);

--
-- Indexes for table `guardianlink`
--
ALTER TABLE `guardianlink`
  ADD PRIMARY KEY (`tenantId`,`memberId`,`studentId`),
  ADD KEY `GuardianLink_tenantId_studentId_fkey` (`tenantId`,`studentId`);

--
-- Indexes for table `holiday`
--
ALTER TABLE `holiday`
  ADD PRIMARY KEY (`tenantId`,`date`);

--
-- Indexes for table `identitycounter`
--
ALTER TABLE `identitycounter`
  ADD PRIMARY KEY (`tenantId`,`kind`);

--
-- Indexes for table `installment`
--
ALTER TABLE `installment`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Installment_tenantId_id_key` (`tenantId`,`id`),
  ADD UNIQUE KEY `active_installment_due` (`tenantId`,`studentId`,`due`,`archiveKey`);

--
-- Indexes for table `installmentrevision`
--
ALTER TABLE `installmentrevision`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `InstallmentRevision_tenantId_installmentId_version_key` (`tenantId`,`installmentId`,`version`);

--
-- Indexes for table `integration`
--
ALTER TABLE `integration`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Integration_tenantId_provider_key` (`tenantId`,`provider`);

--
-- Indexes for table `lessoncancellation`
--
ALTER TABLE `lessoncancellation`
  ADD PRIMARY KEY (`tenantId`,`lessonId`,`date`);

--
-- Indexes for table `loginsession`
--
ALTER TABLE `loginsession`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `LoginSession_digest_key` (`digest`),
  ADD KEY `LoginSession_userId_expires_idx` (`userId`,`expires`);

--
-- Indexes for table `membership`
--
ALTER TABLE `membership`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Membership_tenantId_userId_key` (`tenantId`,`userId`),
  ADD UNIQUE KEY `Membership_tenantId_id_key` (`tenantId`,`id`),
  ADD KEY `Membership_userId_fkey` (`userId`);

--
-- Indexes for table `paper`
--
ALTER TABLE `paper`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Paper_tenantId_batchId_series_title_key` (`tenantId`,`batchId`,`series`,`title`);

--
-- Indexes for table `paperkeycorrection`
--
ALTER TABLE `paperkeycorrection`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `PaperKeyCorrection_paperId_revision_key` (`paperId`,`revision`);

--
-- Indexes for table `paperseat`
--
ALTER TABLE `paperseat`
  ADD PRIMARY KEY (`paperId`,`studentId`),
  ADD KEY `PaperSeat_deadline_submitted_idx` (`deadline`,`submitted`);

--
-- Indexes for table `program`
--
ALTER TABLE `program`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Program_tenantId_name_key` (`tenantId`,`name`);

--
-- Indexes for table `publicidentity`
--
ALTER TABLE `publicidentity`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `PublicIdentity_code_key` (`code`),
  ADD UNIQUE KEY `PublicIdentity_tenantId_kind_number_key` (`tenantId`,`kind`,`number`),
  ADD UNIQUE KEY `PublicIdentity_tenantId_code_key` (`tenantId`,`code`),
  ADD UNIQUE KEY `PublicIdentity_tenantId_memberId_kind_key` (`tenantId`,`memberId`,`kind`);

--
-- Indexes for table `ratebucket`
--
ALTER TABLE `ratebucket`
  ADD PRIMARY KEY (`key`),
  ADD KEY `RateBucket_until_idx` (`until`);

--
-- Indexes for table `resource`
--
ALTER TABLE `resource`
  ADD PRIMARY KEY (`id`),
  ADD KEY `Resource_tenantId_batchId_fkey` (`tenantId`,`batchId`);

--
-- Indexes for table `sandboxorder`
--
ALTER TABLE `sandboxorder`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `SandboxOrder_providerOrder_key` (`providerOrder`),
  ADD UNIQUE KEY `SandboxOrder_payment_key` (`payment`),
  ADD KEY `SandboxOrder_tenantId_installmentId_createdAt_idx` (`tenantId`,`installmentId`,`createdAt`);

--
-- Indexes for table `savedquestion`
--
ALTER TABLE `savedquestion`
  ADD PRIMARY KEY (`id`),
  ADD KEY `SavedQuestion_memberId_createdAt_idx` (`memberId`,`createdAt`);

--
-- Indexes for table `student`
--
ALTER TABLE `student`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Student_memberId_key` (`memberId`),
  ADD UNIQUE KEY `Student_tenantId_memberId_key` (`tenantId`,`memberId`),
  ADD UNIQUE KEY `Student_tenantId_enrollment_key` (`tenantId`,`enrollment`),
  ADD UNIQUE KEY `Student_tenantId_id_key` (`tenantId`,`id`),
  ADD KEY `Student_tenantId_batchId_idx` (`tenantId`,`batchId`),
  ADD KEY `Student_tenantId_deactivatedAt_idx` (`tenantId`,`deactivatedAt`),
  ADD KEY `Student_deactivatedAt_id_idx` (`deactivatedAt`,`id`);

--
-- Indexes for table `subject`
--
ALTER TABLE `subject`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Subject_tenantId_id_key` (`tenantId`,`id`),
  ADD UNIQUE KEY `Subject_tenantId_name_key` (`tenantId`,`name`);

--
-- Indexes for table `syllabustopic`
--
ALTER TABLE `syllabustopic`
  ADD PRIMARY KEY (`id`),
  ADD KEY `syllabus_topic_scope` (`tenantId`,`yearId`,`batchId`,`subjectId`);

--
-- Indexes for table `teachingassignment`
--
ALTER TABLE `teachingassignment`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `TeachingAssignment_memberId_yearId_batchId_subjectId_key` (`memberId`,`yearId`,`batchId`,`subjectId`),
  ADD KEY `TeachingAssignment_tenantId_memberId_idx` (`tenantId`,`memberId`),
  ADD KEY `TeachingAssignment_tenantId_yearId_batchId_subjectId_idx` (`tenantId`,`yearId`,`batchId`,`subjectId`);

--
-- Indexes for table `tenant`
--
ALTER TABLE `tenant`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `Tenant_slug_key` (`slug`);

--
-- Indexes for table `timetablenotice`
--
ALTER TABLE `timetablenotice`
  ADD PRIMARY KEY (`id`),
  ADD KEY `timetable_notice_feed` (`tenantId`,`batchId`,`createdAt`);

--
-- Indexes for table `tuitionpayment`
--
ALTER TABLE `tuitionpayment`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `TuitionPayment_tenantId_reference_key` (`tenantId`,`reference`),
  ADD UNIQUE KEY `TuitionPayment_tenantId_receiptNumber_key` (`tenantId`,`receiptNumber`),
  ADD UNIQUE KEY `TuitionPayment_tenantId_id_key` (`tenantId`,`id`),
  ADD KEY `TuitionPayment_tenantId_installmentId_idx` (`tenantId`,`installmentId`);

--
-- Indexes for table `tuitionrefund`
--
ALTER TABLE `tuitionrefund`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `TuitionRefund_tenantId_reference_key` (`tenantId`,`reference`),
  ADD KEY `TuitionRefund_tenantId_paymentId_idx` (`tenantId`,`paymentId`);

--
-- Indexes for table `user`
--
ALTER TABLE `user`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `User_email_key` (`email`),
  ADD KEY `User_mobile_verified_idx` (`mobile`,`verified`);

--
-- Indexes for table `weeklylesson`
--
ALTER TABLE `weeklylesson`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `WeeklyLesson_tenantId_id_key` (`tenantId`,`id`),
  ADD KEY `WeeklyLesson_tenantId_weekday_lastDate_idx` (`tenantId`,`weekday`,`lastDate`),
  ADD KEY `WeeklyLesson_tenantId_assignmentId_idx` (`tenantId`,`assignmentId`),
  ADD KEY `WeeklyLesson_tenantId_memberId_idx` (`tenantId`,`memberId`),
  ADD KEY `WeeklyLesson_tenantId_yearId_batchId_subjectId_idx` (`tenantId`,`yearId`,`batchId`,`subjectId`);

--
-- Indexes for table `_prisma_migrations`
--
ALTER TABLE `_prisma_migrations`
  ADD PRIMARY KEY (`id`);

--
-- Constraints for dumped tables
--

--
-- Constraints for table `academicyear`
--
ALTER TABLE `academicyear`
  ADD CONSTRAINT `AcademicYear_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `attendance`
--
ALTER TABLE `attendance`
  ADD CONSTRAINT `Attendance_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `auditevent`
--
ALTER TABLE `auditevent`
  ADD CONSTRAINT `AuditEvent_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `authchallenge`
--
ALTER TABLE `authchallenge`
  ADD CONSTRAINT `AuthChallenge_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `batch`
--
ALTER TABLE `batch`
  ADD CONSTRAINT `Batch_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Batch_tenantId_program_fkey` FOREIGN KEY (`tenantId`,`program`) REFERENCES `program` (`tenantId`, `name`);

--
-- Constraints for table `batchsubject`
--
ALTER TABLE `batchsubject`
  ADD CONSTRAINT `BatchSubject_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `BatchSubject_tenantId_subjectId_fkey` FOREIGN KEY (`tenantId`,`subjectId`) REFERENCES `subject` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `BatchSubject_tenantId_yearId_fkey` FOREIGN KEY (`tenantId`,`yearId`) REFERENCES `academicyear` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `batchterm`
--
ALTER TABLE `batchterm`
  ADD CONSTRAINT `BatchTerm_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `BatchTerm_tenantId_yearId_fkey` FOREIGN KEY (`tenantId`,`yearId`) REFERENCES `academicyear` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `classmark`
--
ALTER TABLE `classmark`
  ADD CONSTRAINT `ClassMark_tenantId_lessonId_fkey` FOREIGN KEY (`tenantId`,`lessonId`) REFERENCES `weeklylesson` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `ClassMark_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `enquiry`
--
ALTER TABLE `enquiry`
  ADD CONSTRAINT `Enquiry_tenantId_code_fkey` FOREIGN KEY (`tenantId`,`code`) REFERENCES `publicidentity` (`tenantId`, `code`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Enquiry_tenantId_creatorId_fkey` FOREIGN KEY (`tenantId`,`creatorId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Enquiry_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `enquirynote`
--
ALTER TABLE `enquirynote`
  ADD CONSTRAINT `EnquiryNote_enquiryId_fkey` FOREIGN KEY (`enquiryId`) REFERENCES `enquiry` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `enrollmentperiod`
--
ALTER TABLE `enrollmentperiod`
  ADD CONSTRAINT `EnrollmentPeriod_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `EnrollmentPeriod_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `examresult`
--
ALTER TABLE `examresult`
  ADD CONSTRAINT `ExamResult_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `extrarole`
--
ALTER TABLE `extrarole`
  ADD CONSTRAINT `ExtraRole_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `membership` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `facultybatch`
--
ALTER TABLE `facultybatch`
  ADD CONSTRAINT `FacultyBatch_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `FacultyBatch_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `guardianlink`
--
ALTER TABLE `guardianlink`
  ADD CONSTRAINT `GuardianLink_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `GuardianLink_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `holiday`
--
ALTER TABLE `holiday`
  ADD CONSTRAINT `Holiday_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `identitycounter`
--
ALTER TABLE `identitycounter`
  ADD CONSTRAINT `IdentityCounter_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `installment`
--
ALTER TABLE `installment`
  ADD CONSTRAINT `Installment_tenantId_studentId_fkey` FOREIGN KEY (`tenantId`,`studentId`) REFERENCES `student` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `installmentrevision`
--
ALTER TABLE `installmentrevision`
  ADD CONSTRAINT `InstallmentRevision_tenantId_installmentId_fkey` FOREIGN KEY (`tenantId`,`installmentId`) REFERENCES `installment` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `integration`
--
ALTER TABLE `integration`
  ADD CONSTRAINT `Integration_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `lessoncancellation`
--
ALTER TABLE `lessoncancellation`
  ADD CONSTRAINT `LessonCancellation_tenantId_lessonId_fkey` FOREIGN KEY (`tenantId`,`lessonId`) REFERENCES `weeklylesson` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `loginsession`
--
ALTER TABLE `loginsession`
  ADD CONSTRAINT `LoginSession_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `membership`
--
ALTER TABLE `membership`
  ADD CONSTRAINT `Membership_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Membership_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `paperkeycorrection`
--
ALTER TABLE `paperkeycorrection`
  ADD CONSTRAINT `PaperKeyCorrection_paperId_fkey` FOREIGN KEY (`paperId`) REFERENCES `paper` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `paperseat`
--
ALTER TABLE `paperseat`
  ADD CONSTRAINT `PaperSeat_paperId_fkey` FOREIGN KEY (`paperId`) REFERENCES `paper` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `program`
--
ALTER TABLE `program`
  ADD CONSTRAINT `Program_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `publicidentity`
--
ALTER TABLE `publicidentity`
  ADD CONSTRAINT `PublicIdentity_tenantId_kind_fkey` FOREIGN KEY (`tenantId`,`kind`) REFERENCES `identitycounter` (`tenantId`, `kind`) ON UPDATE CASCADE,
  ADD CONSTRAINT `PublicIdentity_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `resource`
--
ALTER TABLE `resource`
  ADD CONSTRAINT `Resource_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Resource_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `sandboxorder`
--
ALTER TABLE `sandboxorder`
  ADD CONSTRAINT `SandboxOrder_tenantId_installmentId_fkey` FOREIGN KEY (`tenantId`,`installmentId`) REFERENCES `installment` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `savedquestion`
--
ALTER TABLE `savedquestion`
  ADD CONSTRAINT `SavedQuestion_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `membership` (`id`) ON DELETE CASCADE ON UPDATE CASCADE;

--
-- Constraints for table `student`
--
ALTER TABLE `student`
  ADD CONSTRAINT `Student_tenantId_batchId_fkey` FOREIGN KEY (`tenantId`,`batchId`) REFERENCES `batch` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Student_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `Student_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `subject`
--
ALTER TABLE `subject`
  ADD CONSTRAINT `Subject_tenantId_fkey` FOREIGN KEY (`tenantId`) REFERENCES `tenant` (`id`) ON UPDATE CASCADE;

--
-- Constraints for table `syllabustopic`
--
ALTER TABLE `syllabustopic`
  ADD CONSTRAINT `SyllabusTopic_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`,`yearId`,`batchId`,`subjectId`) REFERENCES `batchsubject` (`tenantId`, `yearId`, `batchId`, `subjectId`) ON UPDATE CASCADE;

--
-- Constraints for table `teachingassignment`
--
ALTER TABLE `teachingassignment`
  ADD CONSTRAINT `TeachingAssignment_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `TeachingAssignment_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`,`yearId`,`batchId`,`subjectId`) REFERENCES `batchsubject` (`tenantId`, `yearId`, `batchId`, `subjectId`) ON UPDATE CASCADE;

--
-- Constraints for table `tuitionpayment`
--
ALTER TABLE `tuitionpayment`
  ADD CONSTRAINT `TuitionPayment_tenantId_installmentId_fkey` FOREIGN KEY (`tenantId`,`installmentId`) REFERENCES `installment` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `tuitionrefund`
--
ALTER TABLE `tuitionrefund`
  ADD CONSTRAINT `TuitionRefund_tenantId_paymentId_fkey` FOREIGN KEY (`tenantId`,`paymentId`) REFERENCES `tuitionpayment` (`tenantId`, `id`) ON UPDATE CASCADE;

--
-- Constraints for table `weeklylesson`
--
ALTER TABLE `weeklylesson`
  ADD CONSTRAINT `WeeklyLesson_tenantId_memberId_fkey` FOREIGN KEY (`tenantId`,`memberId`) REFERENCES `membership` (`tenantId`, `id`) ON UPDATE CASCADE,
  ADD CONSTRAINT `WeeklyLesson_tenantId_yearId_batchId_subjectId_fkey` FOREIGN KEY (`tenantId`,`yearId`,`batchId`,`subjectId`) REFERENCES `batchsubject` (`tenantId`, `yearId`, `batchId`, `subjectId`) ON UPDATE CASCADE;
COMMIT;

/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
