package com.pramtech.votify;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * Main Spring Boot application class for PramtechVotify Services
 * Provides additional backend services including analytics, notifications, and data processing
 */
@SpringBootApplication
@EnableCaching
@EnableScheduling
public class VotifyServicesApplication {

    public static void main(String[] args) {
        SpringApplication.run(VotifyServicesApplication.class, args);
    }
} 