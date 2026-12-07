/* DEMONSTRATION PROGRAM - not an official resource */
#include <stdio.h>

int main(void) {
    int n;
    double sum = 0, value;

    printf("How many numbers? ");
    if (scanf("%d", &n) != 1 || n <= 0) {
        printf("Please enter a positive number.\n");
        return 1;
    }
    for (int i = 1; i <= n; i++) {
        printf("Number %d: ", i);
        scanf("%lf", &value);
        sum += value;
    }
    printf("Average = %.2f\n", sum / n);
    return 0;
}
