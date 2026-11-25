#!/bin/sh
# Runs automatically when LocalStack is ready: creates the queue used for task events.
awslocal sqs create-queue --queue-name task-events
echo "SQS queue 'task-events' created"
