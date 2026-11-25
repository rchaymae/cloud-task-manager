package com.chaymae.taskmanager.event;

import io.awspring.cloud.sqs.operations.SqsTemplate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnProperty(name = "app.events.mode", havingValue = "sqs", matchIfMissing = true)
public class SqsActivityPublisher implements ActivityPublisher {

    private final SqsTemplate sqsTemplate;

    @Value("${app.events.queue}")
    private String queue;

    @Override
    public void publish(ProjectActivityEvent event) {
        try {
            sqsTemplate.send(queue, event);
            log.debug("Published {} for project {} to SQS", event.type(), event.projectId());
        } catch (Exception ex) {
            // Notifications are best-effort: never fail the user's request because the queue is down.
            log.warn("Could not publish {} to SQS queue '{}': {}", event.type(), queue, ex.getMessage());
        }
    }
}
