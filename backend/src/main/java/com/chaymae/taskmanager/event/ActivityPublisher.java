package com.chaymae.taskmanager.event;

/** Sends activity events to wherever they are processed (SQS or in-process). */
public interface ActivityPublisher {

    void publish(ProjectActivityEvent event);
}
