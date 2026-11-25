package com.chaymae.taskmanager.event;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Services raise {@link ProjectActivityEvent}s as Spring application events inside their transaction.
 * They are only forwarded once the transaction has committed, so we never notify about
 * changes that were rolled back.
 */
@Component
@RequiredArgsConstructor
public class AfterCommitActivityForwarder {

    private final ActivityPublisher publisher;

    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void forward(ProjectActivityEvent event) {
        publisher.publish(event);
    }
}
