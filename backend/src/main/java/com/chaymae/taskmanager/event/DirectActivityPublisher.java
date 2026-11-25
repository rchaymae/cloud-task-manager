package com.chaymae.taskmanager.event;

import com.chaymae.taskmanager.notification.NotificationService;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** In-process alternative to SQS (app.events.mode=direct), used in tests and simple setups. */
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.events.mode", havingValue = "direct")
public class DirectActivityPublisher implements ActivityPublisher {

    private final NotificationService notificationService;

    @Override
    public void publish(ProjectActivityEvent event) {
        notificationService.handle(event);
    }
}
