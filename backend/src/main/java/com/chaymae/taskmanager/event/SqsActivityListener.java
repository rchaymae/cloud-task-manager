package com.chaymae.taskmanager.event;

import com.chaymae.taskmanager.notification.NotificationService;
import io.awspring.cloud.sqs.annotation.SqsListener;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Consumes activity events from SQS and turns them into user notifications. */
@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.events.mode", havingValue = "sqs", matchIfMissing = true)
public class SqsActivityListener {

    private final NotificationService notificationService;

    @SqsListener("${app.events.queue}")
    public void onMessage(ProjectActivityEvent event) {
        log.debug("Received {} for project {} from SQS", event.type(), event.projectId());
        notificationService.handle(event);
    }
}
