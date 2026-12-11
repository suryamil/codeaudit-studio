-- CodeAudit Studio - Normalized 6-Table MySQL Schema

CREATE DATABASE IF NOT EXISTS `code_audit_db`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `code_audit_db`;

CREATE TABLE IF NOT EXISTS `users` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `full_name` VARCHAR(120) NOT NULL,
  `email` VARCHAR(255) NOT NULL,
  `password_hash` VARCHAR(255) NOT NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'developer',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_users_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `code_submissions` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `filename` VARCHAR(160) NOT NULL DEFAULT 'main.py',
  `language` VARCHAR(40) NOT NULL,
  `source_code` LONGTEXT NOT NULL,
  `source_type` VARCHAR(24) NOT NULL DEFAULT 'editor',
  `file_size_bytes` INT NOT NULL DEFAULT 0,
  `sha256_hash` VARCHAR(64) NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_code_submissions_user_id` (`user_id`),
  KEY `ix_code_submissions_language` (`language`),
  CONSTRAINT `fk_submissions_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `analysis_results` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `submission_id` INT NOT NULL,
  `user_id` INT NOT NULL,
  `quality_score` FLOAT NOT NULL,
  `maintainability_score` FLOAT NOT NULL,
  `security_score` FLOAT NOT NULL,
  `performance_score` FLOAT NOT NULL,
  `readability_score` FLOAT NOT NULL,
  `reliability_score` FLOAT NOT NULL,
  `cyclomatic_complexity` INT NOT NULL DEFAULT 1,
  `lines_of_code` INT NOT NULL DEFAULT 0,
  `bug_count` INT NOT NULL DEFAULT 0,
  `critical_count` INT NOT NULL DEFAULT 0,
  `high_count` INT NOT NULL DEFAULT 0,
  `medium_count` INT NOT NULL DEFAULT 0,
  `low_count` INT NOT NULL DEFAULT 0,
  `summary` TEXT NOT NULL,
  `recommendations_json` JSON NOT NULL,
  `static_metrics_json` JSON NOT NULL,
  `model_used` VARCHAR(80) NOT NULL,
  `processing_time_ms` INT NOT NULL DEFAULT 0,
  `status` VARCHAR(32) NOT NULL DEFAULT 'completed',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_analysis_results_submission_id` (`submission_id`),
  KEY `ix_analysis_results_user_id` (`user_id`),
  CONSTRAINT `fk_analysis_submission` FOREIGN KEY (`submission_id`) REFERENCES `code_submissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_analysis_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `detected_bugs` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `analysis_id` INT NOT NULL,
  `severity` VARCHAR(20) NOT NULL,
  `category` VARCHAR(50) NOT NULL,
  `line_start` INT NOT NULL DEFAULT 1,
  `line_end` INT NOT NULL DEFAULT 1,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NOT NULL,
  `impact` TEXT NOT NULL,
  `suggestion` TEXT NOT NULL,
  `code_snippet` TEXT NULL,
  `fixed_snippet` TEXT NULL,
  `cwe_id` VARCHAR(32) NULL,
  `is_resolved` TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (`id`),
  KEY `ix_detected_bugs_analysis_id` (`analysis_id`),
  CONSTRAINT `fk_bugs_analysis` FOREIGN KEY (`analysis_id`) REFERENCES `analysis_results` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `corrected_codes` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `submission_id` INT NOT NULL,
  `analysis_id` INT NULL,
  `user_id` INT NOT NULL,
  `original_code` LONGTEXT NOT NULL,
  `corrected_code` LONGTEXT NOT NULL,
  `explanation_summary` TEXT NOT NULL,
  `correction_notes_json` JSON NOT NULL,
  `verification_report_json` JSON NOT NULL,
  `model_used` VARCHAR(80) NOT NULL,
  `is_applied` TINYINT(1) NOT NULL DEFAULT 0,
  `applied_at` DATETIME NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_corrected_codes_submission_id` (`submission_id`),
  KEY `ix_corrected_codes_analysis_id` (`analysis_id`),
  CONSTRAINT `fk_corrected_submission` FOREIGN KEY (`submission_id`) REFERENCES `code_submissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_corrected_analysis` FOREIGN KEY (`analysis_id`) REFERENCES `analysis_results` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_corrected_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `analysis_history` (
  `id` INT NOT NULL AUTO_INCREMENT,
  `user_id` INT NOT NULL,
  `submission_id` INT NOT NULL,
  `analysis_id` INT NULL,
  `action_type` VARCHAR(32) NOT NULL DEFAULT 'analyze',
  `title` VARCHAR(200) NOT NULL,
  `filename` VARCHAR(160) NOT NULL,
  `language` VARCHAR(40) NOT NULL,
  `quality_score` FLOAT NOT NULL DEFAULT 0,
  `bug_count` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `ix_analysis_history_user_id` (`user_id`),
  KEY `ix_analysis_history_language` (`language`),
  KEY `ix_analysis_history_created_at` (`created_at`),
  CONSTRAINT `fk_history_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_history_submission` FOREIGN KEY (`submission_id`) REFERENCES `code_submissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_history_analysis` FOREIGN KEY (`analysis_id`) REFERENCES `analysis_results` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
