# FA04 at n = 22

The unique minimizer has maximum error 2.494399523794568 to 15 decimal places. Only the 155 specified grid points enter this claim.

Run the following commands from this directory with Python 3 and a C++17 compiler.

```sh
python3 build.py
c++ -O3 -std=c++17 enumerate.cpp -o check
./check > candidates.txt
python3 verify.py candidates.txt
```

The certificate uses the threshold 2.4944. Substituting the coefficient sum eliminates the last variable. Multiplication by 176^43 turns each residual into an integer affine form. Every solution at or below the threshold satisfies the weighted sum-of-squares inequality obtained by multiplying the squared residual bounds by the supplied nonnegative weights. These weights affect only the running time.

Fraction-free symmetric elimination writes this quadratic form as a sum of squares plus a constant. At each step with row u, pivot p and preceding pivot q, the contribution is (u·y)^2/(pq). The script checks every exact division. After subtracting the constant and normalizing the squared radius to 2^56, the coefficients of each form are rounded to the nearest integer using integer square roots. Each of the 21 variables has absolute value at most 2048. Including the constant, the total rounding error per form is at most 21505. The enumeration subtracts this allowance before bounding any branch.

The remaining grid test rounds each basis value at scale 2^39 with an allowance of 22 × 1024. Both tests keep a superset of all solutions. Of 349,058,168 enumeration leaves exactly one survived. The final script checks its constraints and all errors with exact arithmetic. Since its maximum is below the threshold, it is the unique optimum.
